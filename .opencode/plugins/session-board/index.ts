// session-board — «доска» параллельных сессий OpenCode в этом проекте.
//
// Зачем: когда над репозиторием работают несколько сессий, каждая видит только
// свой контекст и легко наступает другой на файлы. Плагин собирает из событий
// сервера реестр сессий (папка/worktree, агент, текущий инструмент, тронутые
// файлы), кладёт короткую сводку в системные инструкции и даёт инструменты
// `team.sessions` / `team.claim` / `team.release`.
//
// Сводка ничего не блокирует: любые её ошибки глушатся. Заявки на файлы живут
// отдельными JSON-файлами вне репозитория, поэтому видны из всех worktree одной
// машины и не перетирают друг друга при перезагрузке локации.

import { Plugin } from "@opencode/plugin"
import { createHash, randomUUID } from "node:crypto"
import {
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

/** Сессия считается живой, если подавала признаки жизни не позже этого срока. */
const ACTIVE_MS = 15 * 60 * 1000
/** Через сколько истекает заявка на файл. */
const CLAIM_MS = 60 * 60 * 1000
/** Сессии, простаивающие дольше, в сводку не попадают. */
const LIST_WINDOW_MS = 3 * 60 * 60 * 1000
/** Сколько сессий показывать в сводке и в инструменте. */
const MAX_LISTED = 6
/** Предел запомненных файлов на сессию. */
const MAX_FILES = 12
/** Предел длины пути в заявке: путь попадает в инструкции других сессий. */
const MAX_PATH = 200
/** Как долго держим список заявок в памяти, чтобы не читать диск на каждый запрос. */
const CLAIMS_CACHE_MS = 1_500
/** Битые файлы заявок старше этого срока убираем. */
const BROKEN_CLAIM_MS = 24 * 60 * 60 * 1000
/** Сколько не пытаемся догрузить чужую/исчезнувшую сессию повторно. */
const SKIP_SESSION_MS = 10 * 60 * 1000

/** Инструменты, которые меняют файлы: только их записываем в «трогал». */
const WRITE_TOOLS = new Set(["edit", "write", "multiedit", "patch", "apply_patch", "notebook_edit"])

/** События, которые плагин слушает. Список явный: дельты стрима не нужны. */
const EVENT_TYPES = [
  "session.created",
  "session.renamed",
  "session.moved",
  "session.deleted",
  "session.execution.started",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.idle",
  "session.tool.input.started",
  "session.tool.called",
  "session.tool.success",
  "session.tool.failed",
] as const

type SessionState = {
  id: string
  parentId?: string
  projectId?: string
  title: string
  directory: string
  agent?: string
  running: boolean
  lastTool?: string
  /** Путь относительно папки сессии → время последней правки. */
  files: Map<string, number>
  seenAt: number
}

type Claim = {
  sessionID: string
  at: number
  note?: string
  /** Путь для показа: относительно основной папки проекта. */
  path: string
  /** Абсолютный путь файла — ключ заявки, не зависит от локации читателя. */
  absolute: string
  /** Папка сессии, которая держит заявку: по ней видно worktree. */
  directory: string
}

const now = () => Date.now()

/** Убирает хвостовые слэши, чтобы сравнивать папки одинаково. */
function trimDirectory(directory: string): string {
  return directory.replace(/[\\/]+$/, "")
}

/** Последний сегмент пути: имя папки или worktree. */
function folderName(directory: string): string {
  const parts = trimDirectory(directory).split(/[\\/]+/)
  return parts[parts.length - 1] || directory
}

/** Регистр путей важен на Linux и macOS и не важен на Windows. */
function comparable(value: string): string {
  return process.platform === "win32" ? value.toLowerCase() : value
}

/** Абсолютный ли путь: `C:\...`, `\\server\...`, `/home/...`. */
function isAbsolutePath(value: string): boolean {
  return /^([a-zA-Z]:[\\/]|[\\/]{1,2})/.test(value.trim())
}

/** Схлопывает `.` и `..`, приводит слэши к прямым, сохраняет корень пути. */
function normalizeAbsolute(value: string): string {
  const unified = value.trim().replace(/\\/g, "/")
  const drive = /^([a-zA-Z]:)\/?/.exec(unified)
  const unc = unified.startsWith("//")
  const rooted = !drive && !unc && unified.startsWith("/")
  const rest = drive ? unified.slice(drive[0].length) : unified

  const parts: string[] = []
  for (const part of rest.split("/")) {
    if (!part || part === ".") continue
    if (part === "..") {
      if (parts.length) parts.pop()
      continue
    }
    parts.push(part)
  }

  const body = parts.join("/")
  if (drive) return `${drive[1].toUpperCase()}/${body}`.replace(/\/+$/, "")
  if (unc) return `//${body}`.replace(/\/+$/, "")
  if (rooted) return `/${body}`.replace(/\/+$/, "")
  return body
}

/** Приводит путь к абсолютному: относительный считается от папки сессии. */
function toAbsolute(file: string, base: string): string {
  const value = file.trim()
  if (isAbsolutePath(value)) return normalizeAbsolute(value)
  const directory = trimDirectory(base).replace(/\\/g, "/")
  return normalizeAbsolute(directory ? `${directory}/${value}` : value)
}

/** Путь относительно основной папки проекта. Посторонний путь остаётся абсолютным. */
function relativePath(absolute: string, base: string): string {
  const directory = trimDirectory(base).replace(/\\/g, "/")
  if (directory && comparable(absolute).startsWith(comparable(directory) + "/")) {
    return absolute.slice(directory.length + 1)
  }
  return absolute
}

/** Ключ для сравнения путей: абсолютный путь в одном регистре для ОС. */
function pathKey(absolute: string): string {
  return comparable(normalizeAbsolute(absolute))
}

/** Убирает управляющие символы: чужой текст попадает в наши инструкции. */
function cleanText(value: string, limit: number): string {
  const text = value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

function ago(timestamp: number): string {
  const minutes = Math.round((now() - timestamp) / 60_000)
  if (minutes < 1) return "только что"
  if (minutes < 60) return `${minutes} мин назад`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} ч назад`
  return `${Math.round(hours / 24)} дн назад`
}

function clock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
}

function shortTitle(state: SessionState): string {
  return cleanText(state.title || "", 70) || "(без названия)"
}

/** Достаёт пути из входа инструмента — форма у разных инструментов разная. */
function pathsFromInput(input: unknown): string[] {
  if (!input || typeof input !== "object") return []
  const record = input as Record<string, unknown>
  const paths: string[] = []
  for (const key of ["filePath", "path", "file", "directory"]) {
    const value = record[key]
    if (typeof value === "string" && value.trim()) paths.push(value.trim())
  }
  return paths
}

export default Plugin.define({
  id: "session-board",
  async setup(ctx) {
    // Сравниваем с основной папкой проекта: сессия может работать в worktree,
    // и тогда её собственный каталог — не «основная папка».
    const canonical = trimDirectory(ctx.location?.project?.canonical ?? ctx.location?.directory ?? "")
    const projectID = ctx.location?.project?.id
    const sessions = new Map<string, SessionState>()
    /** id вызова инструмента → сессия и имя инструмента (в `tool.called` имени нет). */
    const calls = new Map<string, { sessionID: string; name: string }>()
    /** Сессии, которые сейчас догружаем через API (чтобы не ходить дважды). */
    const hydrating = new Set<string>()
    /** Чужие и исчезнувшие сессии: не дёргаем API на каждое их событие. */
    const skipped = new Map<string, number>()

    // ---------- заявки на файлы (вне репозитория) ----------

    // Каталог общий для всех worktree проекта: ключ — основной каталог, а не projectID,
    // потому что у одной папки в базе OpenCode бывает несколько записей проекта.
    const claimScope = `${folderName(canonical).replace(/[^a-zA-Z0-9._-]/g, "_") || "project"}-${createHash("sha1")
      .update(pathKey(canonical))
      .digest("hex")
      .slice(0, 8)}`
    const claimDir = join(homedir(), ".local", "share", "opencode", "session-board", claimScope)

    /** Кэш списка заявок: сводка строится на каждом запросе к модели. */
    let claimsCache: { at: number; claims: Claim[] } | undefined

    function claimFile(key: string): string {
      const name = createHash("sha1").update(key).digest("hex").slice(0, 20)
      return join(claimDir, `${name}.json`)
    }

    function parseClaim(raw: string): Claim | undefined {
      try {
        const parsed = JSON.parse(raw) as Claim
        if (!parsed || typeof parsed.sessionID !== "string") return undefined
        if (typeof parsed.path !== "string" || typeof parsed.at !== "number") return undefined
        const absolute = typeof parsed.absolute === "string" && parsed.absolute
          ? parsed.absolute
          : toAbsolute(parsed.path, canonical)
        return {
          ...parsed,
          path: cleanText(parsed.path, MAX_PATH),
          absolute,
          note: typeof parsed.note === "string" ? cleanText(parsed.note, 60) : undefined,
          directory: typeof parsed.directory === "string" ? parsed.directory : "",
        }
      } catch {
        return undefined
      }
    }

    function claimKey(claim: Claim): string {
      return pathKey(claim.absolute)
    }

    function readClaim(key: string): Claim | undefined {
      try {
        return parseClaim(readFileSync(claimFile(key), "utf8"))
      } catch {
        // файла нет или он недописан — считаем, что заявки нет
        return undefined
      }
    }

    /**
     * Атомарная запись: сначала полный файл рядом, потом `link` (эксклюзивно)
     * или `rename` (перезапись). Читатель никогда не видит пустой файл.
     */
    function writeClaim(claim: Claim, exclusive: boolean): void {
      mkdirSync(claimDir, { recursive: true })
      const target = claimFile(claimKey(claim))
      const data = JSON.stringify(claim)
      const temp = `${target}.${randomUUID()}.tmp`
      try {
        writeFileSync(temp, data, "utf8")
        if (exclusive) {
          linkSync(temp, target)
        } else {
          renameSync(temp, target)
        }
      } catch (error) {
        const code = (error as { code?: string })?.code
        // Некоторые ФС не умеют жёсткие ссылки — тогда пишем напрямую.
        if (code !== "EPERM" && code !== "ENOSYS" && code !== "EXDEV") throw error
        writeFileSync(target, data, { encoding: "utf8", flag: exclusive ? "wx" : "w" })
      } finally {
        rmSync(temp, { force: true })
      }
      invalidateClaims()
    }

    function dropClaim(key: string): void {
      rmSync(claimFile(key), { force: true })
      invalidateClaims()
    }

    function readAllClaims(): Claim[] {
      const result: Claim[] = []
      let names: string[] = []
      try {
        names = readdirSync(claimDir)
      } catch {
        return result
      }
      for (const name of names) {
        if (!name.endsWith(".json")) continue
        try {
          const claim = parseClaim(readFileSync(join(claimDir, name), "utf8"))
          if (claim) result.push(claim)
        } catch {
          // битый файл просто игнорируем (уборка позже)
        }
      }
      return result
    }

    function invalidateClaims() {
      claimsCache = undefined
    }

    function allClaims(): Claim[] {
      if (!claimsCache || now() - claimsCache.at > CLAIMS_CACHE_MS) {
        claimsCache = { at: now(), claims: readAllClaims() }
      }
      return claimsCache.claims
    }

    function claimIsAlive(claim: Claim): boolean {
      if (now() - claim.at > CLAIM_MS) return false
      const owner = sessions.get(claim.sessionID)
      // Долгая генерация может не давать событий дольше ACTIVE_MS — тогда смотрим на running.
      return owner ? owner.running || now() - owner.seenAt < ACTIVE_MS : now() - claim.at < ACTIVE_MS
    }

    function liveClaims(): Claim[] {
      return allClaims().filter((claim) => claimIsAlive(claim))
    }

    // ---------- реестр сессий ----------

    function upsertSession(id: string, patch: Partial<SessionState> & { directory?: string }): SessionState {
      let state = sessions.get(id)
      if (!state) {
        state = {
          id,
          title: "",
          directory: patch.directory ?? canonical,
          running: false,
          files: new Map(),
          seenAt: now(),
        }
        sessions.set(id, state)
      }
      if (patch.title !== undefined) state.title = patch.title
      if (patch.directory !== undefined) state.directory = patch.directory
      if (patch.agent !== undefined) state.agent = patch.agent
      if (patch.parentId !== undefined) state.parentId = patch.parentId
      if (patch.projectId !== undefined) state.projectId = patch.projectId
      if (patch.running !== undefined) state.running = patch.running
      if (patch.lastTool !== undefined) state.lastTool = patch.lastTool
      state.seenAt = now()
      return state
    }

    /**
     * Своя ли это сессия проекта. `projectID` приходит только в `session.created`,
     * а папка — надёжный признак: одна папка не бывает двумя проектами.
     */
    function sameProject(state: SessionState): boolean {
      return (
        (state.projectId !== undefined && projectID !== undefined && state.projectId === projectID) ||
        comparable(trimDirectory(state.directory)) === comparable(canonical)
      )
    }

    /** Догружаем сессию, о которой узнали из события без projectID. */
    function ensureSession(id: string) {
      if (sessions.has(id) || hydrating.has(id)) return
      const until = skipped.get(id)
      if (until !== undefined && now() < until) return
      hydrating.add(id)
      void (async () => {
        try {
          const response = (await ctx.session.get({ sessionID: id })) as unknown as {
            data?: Record<string, any>
          } & Record<string, any>
          const item = response?.data ?? response
          if (!item || typeof item.id !== "string") {
            skipped.set(id, now() + SKIP_SESSION_MS)
            return
          }
          const state = upsertSession(item.id, {
            title: typeof item.title === "string" ? item.title : "",
            directory: item.location?.directory,
            agent: typeof item.agent === "string" ? item.agent : undefined,
            parentId: typeof item.parentID === "string" ? item.parentID : undefined,
            projectId: typeof item.projectID === "string" ? item.projectID : undefined,
          })
          // Чужой проект не держим в реестре вовсе и не переспрашиваем о нём.
          if (!sameProject(state)) {
            sessions.delete(item.id)
            skipped.set(id, now() + SKIP_SESSION_MS)
          }
        } catch {
          // сессия могла исчезнуть — тогда просто не будет записи
          skipped.set(id, now() + SKIP_SESSION_MS)
        } finally {
          hydrating.delete(id)
        }
      })()
    }

    /**
     * Обновляет уже известную сессию. Новую запись здесь не создаём: события
     * `tool.*`/`execution.*` не несут `projectID`, и так в доску попадали бы
     * сессии чужих проектов.
     */
    function touch(id: string, patch: Partial<SessionState>): SessionState | undefined {
      const state = sessions.get(id)
      if (!state) {
        ensureSession(id)
        return undefined
      }
      return upsertSession(id, patch)
    }

    /** Догоняем уже запущенные сессии: события до загрузки плагина мы не слышали. */
    async function seed() {
      const attempts: Array<Record<string, unknown>> = []
      if (projectID) attempts.push({ project: projectID, limit: 50 })
      if (canonical) attempts.push({ directory: canonical, limit: 50 })
      attempts.push({ limit: 50 })

      for (const query of attempts) {
        try {
          const page = (await ctx.session.list(query as never)) as {
            data?: Array<Record<string, any>>
          }
          const items = Array.isArray(page?.data) ? page.data : []
          for (const item of items) {
            if (!item?.id) continue
            if (item.projectID && projectID && item.projectID !== projectID) {
              const directory = item?.location?.directory
              if (!directory || comparable(trimDirectory(directory)) !== comparable(canonical)) continue
            }
            const directory = item?.location?.directory as string | undefined
            const idleAt = item?.time?.idle
            const busyAt = item?.time?.busy
            const state = upsertSession(item.id as string, {
              title: typeof item.title === "string" ? item.title : "",
              directory: directory ?? canonical,
              agent: typeof item.agent === "string" ? item.agent : undefined,
              parentId: typeof item.parentID === "string" ? item.parentID : undefined,
              projectId: typeof item.projectID === "string" ? item.projectID : undefined,
              // «занята, если была занята позже, чем последний раз простаивала»
              running: typeof busyAt === "number" && (typeof idleAt !== "number" || busyAt > idleAt),
            })
            if (typeof item?.time?.updated === "number") state.seenAt = item.time.updated
          }
          return
        } catch {
          // следующий вариант запроса
        }
      }
    }

    function recordFiles(state: SessionState, input: unknown) {
      for (const file of pathsFromInput(input)) {
        const path = cleanText(relativePath(toAbsolute(file, state.directory), state.directory), MAX_PATH)
        if (!path) continue
        state.files.delete(path)
        state.files.set(path, now())
      }
      while (state.files.size > MAX_FILES) {
        const oldest = state.files.keys().next().value
        if (oldest === undefined) break
        state.files.delete(oldest)
      }
    }

    function forgetCalls(sessionID: string) {
      for (const [id, call] of calls) {
        if (call.sessionID === sessionID) calls.delete(id)
      }
    }

    // ---------- события ----------

    function onEvent(event: any) {
      try {
        const type = event?.type as string
        const data = (event?.data ?? {}) as Record<string, any>
        const id = data.sessionID as string | undefined

        // Сессию могли перенести в worktree: у каждого её события есть своя локация.
        // Сверка идёт до switch намеренно: у `session.moved` новое место лежит в `data.location`.
        const known = id ? sessions.get(id) : undefined
        const location = event?.location?.directory
        if (known && typeof location === "string" && location) {
          const next = trimDirectory(location)
          if (comparable(trimDirectory(known.directory)) !== comparable(next)) known.directory = next
        }

        switch (type) {
          case "session.created": {
            if (!id) return
            const state = upsertSession(id, {
              title: typeof data.title === "string" ? data.title : "",
              directory: data.location?.directory,
              agent: typeof data.agent === "string" ? data.agent : undefined,
              parentId: typeof data.parentID === "string" ? data.parentID : undefined,
              projectId: typeof data.projectID === "string" ? data.projectID : undefined,
            })
            // Чужой проект держим вне реестра: в доску он и так не попал бы.
            if (!sameProject(state)) {
              sessions.delete(id)
              skipped.set(id, now() + SKIP_SESSION_MS)
            }
            return
          }

          case "session.renamed":
            if (id) touch(id, { title: typeof data.title === "string" ? data.title : "" })
            return

          case "session.moved": {
            if (!id) return
            const directory = data.location?.directory
            const state = touch(id, {
              directory: typeof directory === "string" ? trimDirectory(directory) : undefined,
              projectId: typeof data.projectID === "string" ? data.projectID : undefined,
            })
            // Переезд в чужой проект — убираем из доски и не переспрашиваем.
            if (state && !sameProject(state)) {
              sessions.delete(id)
              forgetCalls(id)
              skipped.set(id, now() + SKIP_SESSION_MS)
            }
            return
          }

          case "session.deleted":
            if (!id) return
            sessions.delete(id)
            forgetCalls(id)
            // Без кэша: заявка могла появиться только что, а удаление сессии — редко.
            for (const claim of readAllClaims()) {
              if (claim.sessionID !== id) continue
              const key = claimKey(claim)
              const fresh = readClaim(key)
              if (fresh && fresh.sessionID === id) dropClaim(key)
            }
            return

          case "session.execution.started":
            if (id) touch(id, { running: true, lastTool: undefined })
            return

          case "session.execution.succeeded":
          case "session.execution.failed":
          case "session.execution.interrupted":
          case "session.idle":
            if (id) {
              // Инструмент не сбрасываем: в доске полезно видеть, чем сессия занималась.
              touch(id, { running: false })
              forgetCalls(id)
            }
            return

          case "session.tool.input.started": {
            if (!id) return
            const state = touch(id, {
              running: true,
              lastTool: typeof data.name === "string" ? data.name : undefined,
            })
            if (state && typeof data.id === "string" && typeof data.name === "string") {
              calls.set(data.id, { sessionID: id, name: data.name })
            }
            return
          }

          case "session.tool.called": {
            if (!id) return
            const state = touch(id, { running: true })
            if (!state) return
            const call = typeof data.id === "string" ? calls.get(data.id) : undefined
            if (call && WRITE_TOOLS.has(call.name) && data.executed !== false) {
              recordFiles(state, data.input)
            }
            return
          }

          case "session.tool.success":
          case "session.tool.failed":
            if (id) touch(id, {})
            if (typeof data.id === "string") calls.delete(data.id)
            return

          default:
            return
        }
      } catch {
        // одно кривое событие не должно ронять плагин
      }
    }

    // ---------- представление ----------

    function otherSessions(selfID: string | undefined): SessionState[] {
      const list: SessionState[] = []
      for (const state of sessions.values()) {
        if (state.id === selfID) continue
        // Дочерние сессии — это подагенты, а не соседние вкладки: в сводке они лишние.
        if (state.parentId) continue
        if (!sameProject(state)) continue
        if (now() - state.seenAt > LIST_WINDOW_MS) continue
        list.push(state)
      }
      list.sort((a, b) => {
        if (a.running !== b.running) return a.running ? -1 : 1
        return b.seenAt - a.seenAt
      })
      return list
    }

    /** «основная папка» или «worktree <имя>» — главное, что нужно знать о соседе. */
    function where(state: SessionState): string {
      return comparable(trimDirectory(state.directory)) === comparable(canonical)
        ? "основная папка"
        : `worktree ${folderName(state.directory)}`
    }

    function claimOwner(claim: Claim): string {
      const owner = sessions.get(claim.sessionID)
      if (owner) return `«${shortTitle(owner)}», ${where(owner)}`
      return claim.directory ? `сессия, которой уже нет (${folderName(claim.directory)})` : "сессия, которой уже нет"
    }

    function claimLine(claim: Claim): string {
      const note = claim.note ? `, ${cleanText(claim.note, 60)}` : ""
      return `${claim.path} — ${claimOwner(claim)}, с ${clock(claim.at)}${note}`
    }

    /** Короткая сводка для системных инструкций. Пустая строка — нечего сказать. */
    function summary(selfID: string | undefined): string {
      const all = otherSessions(selfID)
      if (!all.length) return ""
      const list = all.slice(0, MAX_LISTED)

      const head = all.length > list.length
        ? `Другие сессии OpenCode в этом проекте (${list.length} из ${all.length}):`
        : `Другие сессии OpenCode в этом проекте (${all.length}):`
      const lines = [head]
      for (const state of list) {
        const tool = state.lastTool
          ? `${state.running ? ", сейчас" : ", последний инструмент"} ${state.lastTool}`
          : ""
        const files = [...state.files.keys()].slice(-2)
        const touched = files.length ? `, трогала ${files.join(", ")}` : ""
        lines.push(`- ${state.running ? "работает" : "простаивает"} (${ago(state.seenAt)}): ${where(state)}${tool}${touched} — «${shortTitle(state)}»`)
      }

      const busy = liveClaims().filter((claim) => claim.sessionID !== selfID)
      if (busy.length) {
        lines.push(`Занято другой сессией: ${busy.slice(0, 4).map((claim) => claim.path).join(", ")}`)
      }
      lines.push(
        "Правило: своя задача — своя ветка и своя worktree; файл, занятый другой сессией, сначала освободить или согласовать (team.claim), чужие файлы не править.",
      )
      return lines.join("\n")
    }

    /** Ячейка markdown-таблицы: без переводов строк, без ломающих `|` и без HTML. */
    function cell(value: string): string {
      return value
        .replace(/\|/g, "\\|")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/`/g, "'")
        .replace(/\s+/g, " ")
        .trim() || "—"
    }

    function board(selfID: string | undefined, includeIdle: boolean, limit: number): string {
      const all = includeIdle
        ? otherSessions(selfID)
        : otherSessions(selfID).filter((state) => state.running || now() - state.seenAt < ACTIVE_MS)
      const shown = all.slice(0, Math.max(1, Math.min(limit, 20)))
      const head = canonical ? `Проект: ${cell(canonical)}` : "Проект"

      if (!shown.length) {
        return `${head} — других активных сессий нет.`
      }

      const parts = [
        `${head} · сессий: ${all.length} (показано ${shown.length})`,
        "",
        "| # | Сессия | Где | Агент | Инструмент | Активность |",
        "|---|--------|-----|-------|--------|------------|",
      ]
      shown.forEach((state, index) => {
        parts.push(
          `| ${index + 1} | «${cell(shortTitle(state))}» | ${cell(where(state))} | ${cell(state.agent ?? "")} | ${cell(state.lastTool ?? "")} | ${cell(state.running ? `${ago(state.seenAt)}, работает` : ago(state.seenAt))} |`,
        )
      })

      const withFiles = shown.filter((state) => state.files.size > 0)
      if (withFiles.length) {
        parts.push("", "Недавно изменённые файлы:", "", "| Сессия | Файлы |", "|--------|-------|")
        for (const state of withFiles) {
          const files = [...state.files.keys()]
          const tail = files.slice(-3)
          const extra = files.length - tail.length
          parts.push(`| «${cell(shortTitle(state))}» | ${cell(tail.join(", ") + (extra > 0 ? `, ещё ${extra}` : ""))} |`)
        }
      }

      const busy = liveClaims()
      if (busy.length) {
        parts.push("", "Заявки на файлы:", "", "| Файл | Кто | С | Пометка |", "|------|-----|---|---------|")
        for (const claim of busy.slice(0, 10)) {
          const mine = claim.sessionID === selfID ? " (эта сессия)" : ""
          parts.push(
            `| ${cell(claim.path)} | ${cell(claimOwner(claim))}${mine} | ${clock(claim.at)} | ${cell(claim.note ?? "")} |`,
          )
        }
        if (busy.length > 10) parts.push("", `…и ещё ${busy.length - 10} заявок.`)
      } else {
        parts.push("", "Заявок на файлы нет.")
      }

      parts.push(
        "",
        "Как пользоваться: `team.claim({ path })` — занять файл перед правкой, `team.release({ path })` — освободить после. Заявка мягкая: предупреждает, но не блокирует.",
      )
      return parts.join("\n")
    }

    // ---------- инструменты ----------

    function text(content: string) {
      return { content }
    }

    /** Папка, от которой считаются относительные пути в этой сессии. */
    function sessionDirectory(selfID: string | undefined): string {
      return sessions.get(selfID ?? "")?.directory ?? ctx.location?.directory ?? canonical
    }

    await ctx.tool.transform((editor) => {
      editor.namespace({
        name: "team",
        description: "Параллельные сессии OpenCode в этом проекте: кто работает, какие файлы трогает, заявки на файлы",
      })

      editor.add({
        name: "sessions",
        description:
          "Показать другие сессии OpenCode в этом проекте: папка или worktree, агент, текущий инструмент, недавно изменённые файлы, заявки на файлы. Вызывать перед правкой общих файлов и при подозрении на конфликт.",
        input: {
          type: "object",
          properties: {
            include_idle: { type: "boolean", description: "Показать и простаивающие сессии" },
            limit: { type: "integer", minimum: 1, maximum: 20, description: "Сколько сессий показать" },
          },
          additionalProperties: false,
        },
        options: { namespace: "team", codemode: true },
        execute: async (input, context) => {
          const query = (input ?? {}) as { include_idle?: boolean; limit?: number }
          const selfID = (context as { sessionID?: string } | undefined)?.sessionID
          return text(board(selfID, query.include_idle === true, query.limit ?? MAX_LISTED))
        },
      })

      editor.add({
        name: "claim",
        description:
          "Занять файл за этой сессией, чтобы другие не правили его одновременно. Если файл уже занят живой сессией — вернёт отказ с именем владельца. Заявка мягкая: она предупреждает, а не блокирует.",
        input: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Путь к файлу относительно папки этой сессии (можно абсолютный)",
            },
            note: { type: "string", description: "Короткая пометка, что именно делаете" },
          },
          required: ["path"],
          additionalProperties: false,
        },
        options: { namespace: "team", codemode: true },
        execute: async (input, context) => {
          const query = (input ?? {}) as { path?: string; note?: string }
          const selfID = (context as { sessionID?: string } | undefined)?.sessionID
          const raw = (query.path ?? "").trim()
          if (!raw) return text("Не указан путь к файлу.")
          if (!selfID) return text("Не удалось определить текущую сессию — заявка не создана.")

          const base = sessionDirectory(selfID)
          const absolute = toAbsolute(raw, base)
          const display = cleanText(relativePath(absolute, canonical), MAX_PATH)
          if (!display) return text("Не указан путь к файлу.")

          const key = pathKey(absolute)
          const existing = readClaim(key)
          if (existing && existing.sessionID !== selfID && claimIsAlive(existing)) {
            return text(`Файл занят: ${claimLine(existing)}. Возьмите другой файл или согласуйте работу.`)
          }

          const claim: Claim = {
            sessionID: selfID,
            at: now(),
            note: query.note ? cleanText(query.note, 60) : undefined,
            path: display,
            absolute,
            directory: base,
          }
          try {
            // Эксклюзивная запись: если заявку успел создать кто-то другой, не затираем её.
            writeClaim(claim, true)
          } catch (error) {
            if ((error as { code?: string })?.code !== "EEXIST") {
              return text(`Не удалось сохранить заявку: ${String(error)}`)
            }
            const fresh = readClaim(key)
            if (fresh && fresh.sessionID !== selfID && claimIsAlive(fresh)) {
              return text(`Файл занят: ${claimLine(fresh)}. Возьмите другой файл или согласуйте работу.`)
            }
            try {
              writeClaim(claim, false)
            } catch (writeError) {
              return text(`Не удалось сохранить заявку: ${String(writeError)}`)
            }
          }
          return text(`Занято за этой сессией: ${claim.path}. Не забудьте team.release после правки.`)
        },
      })

      editor.add({
        name: "release",
        description: "Освободить файл, занятый этой сессией.",
        input: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Путь к файлу относительно папки этой сессии (можно абсолютный)",
            },
          },
          required: ["path"],
          additionalProperties: false,
        },
        options: { namespace: "team", codemode: true },
        execute: async (input, context) => {
          const query = (input ?? {}) as { path?: string }
          const selfID = (context as { sessionID?: string } | undefined)?.sessionID
          const raw = (query.path ?? "").trim()
          if (!raw) return text("Не указан путь к файлу.")

          const base = sessionDirectory(selfID)
          const key = pathKey(toAbsolute(raw, base))
          const existing = readClaim(key)
          if (!existing) return text("Этот файл не занят.")
          if (existing.sessionID !== selfID) {
            return text(`Файл занят другой сессией: ${claimLine(existing)}. Освободить может только она.`)
          }
          dropClaim(key)
          return text(`Освобождено: ${existing.path}.`)
        },
      })
    })

    // ---------- слэш-команда ----------

    try {
      await ctx.command.transform((editor) => {
        editor.add({
          name: "team-sessions",
          description: "Показать доску параллельных сессий: кто работает, в какой папке или worktree, что правит",
          execute: async ({ sessionID, prompt, delivery }: { sessionID: string; prompt?: { text?: string }; delivery?: string }) => {
            const extra = prompt?.text?.trim()
            await ctx.session.prompt({
              sessionID,
              text:
                "Покажи доску параллельных сессий: вызови team.sessions с include_idle: true и limit: 20 и выведи таблицы как есть — не пересказывай, не меняй колонки и не оборачивай в блок кода." +
                (extra ? `\n\nДополнительно от пользователя: ${extra}` : ""),
              delivery: (delivery as never) ?? undefined,
            })
          },
        })
      })
    } catch {
      // без команды плагин остаётся полезным: сводка и team.* работают
    }

    // ---------- сводка в системные инструкции ----------

    let hookRegistration: { dispose?: () => Promise<void> } | undefined
    try {
      hookRegistration = (await ctx.session.hook("context", (event: any) => {
        try {
          const block = summary(event?.sessionID)
          if (!block) return
          event.system.push({ type: "text", text: block })
        } catch {
          // сводка не должна ломать запрос к модели
        }
      })) as { dispose?: () => Promise<void> }
    } catch {
      // без хука плагин остаётся полезным: инструменты team.* работают
    }

    // ---------- поток событий ----------

    const controller = new AbortController()
    void (async () => {
      try {
        // Список типов сужает поток: дельты стрима сервер не шлёт вовсе.
        const events = ctx.event.subscribe({
          types: [...EVENT_TYPES] as never,
          signal: controller.signal,
        })
        for await (const event of events) {
          onEvent(event)
        }
      } catch {
        // поток закроется при остановке плагина
      }
    })()

    await seed()

    const sweeper = setInterval(() => {
      try {
        // Истёкшие заявки.
        for (const claim of allClaims()) {
          if (claimIsAlive(claim)) continue
          const key = claimKey(claim)
          const fresh = readClaim(key)
          if (fresh && !claimIsAlive(fresh)) dropClaim(key)
        }
        // Битые файлы (обрыв записи, ручная правка) — старше суток удаляем.
        let names: string[] = []
        try {
          names = readdirSync(claimDir)
        } catch {
          names = []
        }
        for (const name of names) {
          if (!name.endsWith(".json")) continue
          const full = join(claimDir, name)
          try {
            if (parseClaim(readFileSync(full, "utf8"))) continue
            if (now() - statSync(full).mtimeMs > BROKEN_CLAIM_MS) rmSync(full, { force: true })
          } catch {
            // файл исчез между чтением и удалением
          }
        }
        for (const state of sessions.values()) {
          if (now() - state.seenAt > 7 * 24 * 60 * 60 * 1000) sessions.delete(state.id)
        }
      } catch {
        // уборка не критична
      }
    }, 60_000)

    return async () => {
      clearInterval(sweeper)
      controller.abort()
      try {
        await hookRegistration?.dispose?.()
      } catch {
        // уже снят
      }
    }
  },
})
