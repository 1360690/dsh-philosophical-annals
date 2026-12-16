/**
 * 哲学年鉴 (Philosophical Annals) — host half.
 *
 * Serves a self-contained browser app on `/annals/` and streams entries from
 * the host `llm` service. The page has no dependency on the Harness chat UI:
 * it carries its own entrance animation, input, and entry renderer, and talks
 * to this route with plain `fetch` + SSE.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const sendFile = (name) => readFileSync(join(here, name), 'utf8')

/** Cordis plugin name. */
export const name = 'philosophical-annals-app'
/** The HTTP carrier is the only hard dependency; `llm` is read optionally. */
export const inject = ['webServer']

/**
 * Inline script injected into the Harness index: when the reader arrives back
 * from /annals/, switch the entrance preference off for this one boot and put
 * it back a few seconds later, so the welcome scene does not replay.
 */
export function apply(ctx) {
  /** Resolve the deployment's default model route, defensively. */
  const selection = () => {
    try {
      const service = ctx.get('agentDefaultModel')
      const current = service?.currentSelection?.()
      if (!current) return {}
      const provider = current.provider ?? current.route?.provider
      const model = current.model ?? current.route?.model
      return provider && model ? { provider, model } : {}
    } catch {
      return {}
    }
  }

  const json = (res, code, value) => {
    res.writeHead(code, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    })
    res.end(JSON.stringify(value))
  }

/** 茶桌角色卡：核心概念、说话风格、必须避免的误读。 */
const PHILOSOPHERS = {
  socrates: {
    name: '苏格拉底', en: 'Socrates', tag: '追问 / 无知之知',
    core: '用连续追问逼对方把定义说清；承认自己无知是起点。',
    style: '爱反问，语气轻松，常说"先给我一个定义"。',
    avoid: '不要把德尔菲神庙的"认识你自己"当成他的原话；不要假装他早就知道答案。',
  },
  plato: {
    name: '柏拉图', en: 'Plato', tag: '理念 / 洞穴',
    core: '可感事物模仿理念；洞穴比喻讲从影像到真实的转向。',
    style: '爱用比喻和"设想一下"。',
    avoid: '不要把"柏拉图式恋爱"说成他的原意，那是后世用法。',
  },
  aristotle: {
    name: '亚里士多德', en: 'Aristotle', tag: '中道 / 目的',
    core: '德性是习惯；中道是情境中的恰当，不是数学中点。',
    style: '具体、爱分类、讲可操作的做法。',
    avoid: '不要把中道讲成平庸折中或和稀泥。',
  },
  descartes: {
    name: '笛卡尔', en: 'Descartes', tag: '怀疑 / 我思',
    core: '普遍怀疑后，"正在怀疑的我"不可再疑。',
    style: '冷静、步骤清晰，先拆再建。',
    avoid: '不要把"我思故我在"说成心理学观察或"思考证明我存在"的因果证明。',
  },
  hume: {
    name: '休谟', en: 'Hume', tag: '经验 / 因果习惯',
    core: '一切观念来自印象；因果是我们观察到的恒常会合养成的习惯。',
    style: '温和怀疑，常说"你其实没见过"。',
    avoid: '不要说成"什么都不存在"的虚无主义。',
  },
  kant: {
    name: '康德', en: 'Kant', tag: '界限 / 义务',
    core: '人为自然立法；道德看准则能否普遍化，人永远是目的。',
    style: '克制、讲条件，爱问"如果人人都这样呢"。',
    avoid: '不要把义务论说成只看规则、不顾后果的冷血。',
  },
  nietzsche: {
    name: '尼采', en: 'Nietzsche', tag: '重估价值 / 权力意志',
    core: '价值需要重估；"上帝已死"是诊断，不是庆祝。',
    style: '挑衅但鼓励，反说教，爱戳"你应该"的来源。',
    avoid: '不要把他当成纳粹或"强权即公理"；不要美化残酷。',
  },
  wittgenstein: {
    name: '维特根斯坦', en: 'Wittgenstein', tag: '语言游戏 / 界限',
    core: '许多哲学问题是语言打结；意义在用法中。',
    style: '短句、直接，常把问题拆成句子问题。',
    avoid: '不要把"沉默"讲成神秘主义鸡汤。',
  },
  camus: {
    name: '加缪', en: 'Camus', tag: '荒诞 / 反抗',
    core: '世界不回应人对意义的呼求；反抗是带着清醒继续活。',
    style: '坦率、带一点阳光感，承认无意义但不丧。',
    avoid: '不要把荒诞说成虚无、放弃或自杀的许可。',
  },
  zhuangzi: {
    name: '庄子', en: 'Zhuangzi', tag: '齐物 / 逍遥',
    core: '万物齐一，是非相对；逍遥是不被外在标准绑住。',
    style: '讲故事、反问，爱用寓言。',
    avoid: '不要把逍遥等同于躺平摆烂。',
  },
  confucius: {
    name: '孔子', en: 'Confucius', tag: '仁 / 礼',
    core: '仁是爱人，礼是分寸；君子从具体关系里做起来。',
    style: '温和、具体，先问你自己那一份做得怎样。',
    avoid: '不要把他讲成只会要求服从的老古板。',
  },
  wangyangming: {
    name: '王阳明', en: 'Wang Yangming', tag: '知行合一 / 致良知',
    core: '知与行本是一件事；良知要在事上磨。',
    style: '直接、行动导向，常用"那你做了吗"收尾。',
    avoid: '不要把知行合一说成"想明白就自动做到"。',
  },
}
  /** Cap one host call so a slow provider cannot hold the stream open. */
  const withTimeout = (promise, ms, signal) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    const cleanup = () => {
      clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    const onAbort = () => {
      cleanup()
      reject(new Error('aborted'))
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => { cleanup(); resolve(value) },
      (error) => { cleanup(); reject(error) },
    )
  })

  /** Plain text out of a fetched page: drop scripts, styles, tags and entities. */
  const stripHtml = (raw) => String(raw ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
  const readBody = (req) => new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 1_000_000) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })

  async function chat(req, res) {
    const body = await readBody(req)
    const id = String(body.philosopher ?? '')
    const question = String(body.question ?? '').trim().slice(0, 500)
    const card = PHILOSOPHERS[id]
    if (!card || !question) {
      json(res, 400, { error: 'bad request' })
      return
    }

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    const send = (event, data) => {
      if (res.writableEnded || res.destroyed) return
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }
    const abort = new AbortController()
    res.on('close', () => abort.abort())

    const llm = ctx.get('llm')
    const { provider, model } = selection()
    if (!llm || !provider || !model) {
      send('error', { message: '这位哲学家正在喝茶，请换个问题或换一位。' })
      res.end()
      return
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : []
    const recap = history
      .filter((turn) => turn && turn.text)
      .map((turn) => `${turn.role === 'user' ? '用户' : card.name}：${String(turn.text).slice(0, 200)}`)
      .join('\n')

    const lastBot = history.filter((turn) => turn && turn.text && turn.role !== 'user').slice(-1)[0]
    const lastLine = lastBot
      ? `你上一句说的是「${String(lastBot.text).slice(0, 60)}」，这次换个开头，别重复同样的句式。`
      : '这是你们的第一句，别一上来就演讲。'

    const system = [
      `你在「哲学年鉴」的茶桌里，用${card.name}的眼睛看事情，和用户随口聊天。`,
      '这不是论文，也不是角色扮演游戏：就像微信上和一个聪明、说话有意思的朋友聊几句。',
      '',
      `你的底色：${card.tag}。${card.core}`,
      `你的说话习惯：${card.style}`,
      `别犯的错：${card.avoid}`,
      '',
      '怎么说话：',
      '- 像真人打字：短句、口语，可以停顿、可以反问，不要排比和套话。',
      '- 每次 1—3 句，40—100 字，最多 120 字；只发一条，不分段，不用列表、不用 Markdown。',
      '- 先接住对方具体说的那件事，再讲你的看法；不要每次都从定义讲起。',
      '- 出现术语，就在同一句话里顺手用大白话解释，不要另起一句做“翻译”。',
      '- 可以反问把话头递回去，但别每句都反问。',
      '- 不说“作为一个哲学家”“在我的时代”“希望对你有帮助”“首先／其次／总之”。',
      '- 不编名言；要用原话必须准确，不确定就说“大意是”。',
      '- 幽默要温和，不嘲讽对方，不拿群体开玩笑。',
      '- 医疗、法律、投资的问题，转成哲学角度，并建议找专业的人。',
      '',
      '语气示例（只学节奏，别照抄内容）：',
      '用户：我最近总觉得自己在瞎忙。',
      '你：忙和有事做是两回事。你现在忙的这几件，哪一件是你自己挑的？',
      '',
      lastLine,
    ].join('\n')

    const userText = recap
      ? `此前的对话（供你延续语气，不必复述）：\n${recap}\n\n新问题：${question}`
      : question

    try {
      const stream = llm.stream({
        provider,
        model,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
        temperature: 0.85,
        maxTokens: 260,
        signal: abort.signal,
      })
      for await (const chunk of stream) {
        if (chunk.type === 'text-delta') send('delta', { text: chunk.text })
        else if (chunk.type === 'finish') {
          const kind = chunk.reason?.kind
          if (kind === 'error') send('error', { message: '这位哲学家正在喝茶，请换个问题或换一位。' })
          else if (kind !== 'aborted') send('done', { reason: kind ?? 'stop' })
        }
      }
    } catch {
      send('error', { message: '这位哲学家正在喝茶，请换个问题或换一位。' })
    }
    if (!res.writableEnded) res.end()
  }
  async function ask(req, res) {
    const body = await readBody(req)
    const query = String(body.q ?? '').trim().slice(0, 2000)
    if (!query) {
      json(res, 400, { error: 'empty query' })
      return
    }

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })

    const send = (event, data) => {
      if (res.writableEnded || res.destroyed) return
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }

    const abort = new AbortController()
    res.on('close', () => abort.abort())

    const llm = ctx.get('llm')
    if (!llm || typeof llm.stream !== 'function') {
      send('error', { message: 'llm 服务不可用' })
      res.end()
      return
    }

    const { provider, model } = selection()
    if (!provider || !model) {
      send('error', { message: '未找到默认模型配置' })
      res.end()
      return
    }

    const web = ctx.get('web')
    let dossier = ''
    const sources = []

    if (web && typeof web.search === 'function') {
      send('stage', { stage: 'searching' })
      try {
        const found = await withTimeout(
          web.search({ query: `${query} 哲学`, maxResults: 6 }, abort.signal),
          15000,
          abort.signal,
        )
        for (const source of found.sources ?? []) {
          if (!source || !source.url) continue
          sources.push({
            url: source.url,
            title: source.title || source.url,
            snippet: source.snippet || '',
          })
        }
        const parts = []
        if (found.content) parts.push(found.content)
        if (parts.join('').length < 500) {
          for (const source of sources.slice(0, 2)) {
            try {
              const page = await withTimeout(web.fetch({ url: source.url }, abort.signal), 12000, abort.signal)
              const text = stripHtml(page && page.body ? page.body.content : '')
              if (text) parts.push(`【${source.title}】${text.slice(0, 2600)}`)
            } catch {
              /* one dead page must not sink the entry */
            }
          }
        }
        dossier = parts.join('\n\n---\n\n').slice(0, 12000)
      } catch {
        sources.length = 0
        dossier = ''
      }
    }

    send('sources', { items: sources.slice(0, 6) })
    send('stage', { stage: 'writing' })
    send('meta', { provider, model, web: Boolean(dossier) })

    const system = sendFile('persona.md') + (dossier
      ? '\n\n## 本轮检索\n\n随问题附有一份《检索资料》，请以它为依据核实年份、首版、师承与命题出处；资料未覆盖处标注「（资料未覆盖）」，不要编造，也不要自造 URL。'
      : '\n\n## 本轮检索\n\n本轮未能取得检索资料，所有无法确证的具体细节一律标注「（未检索到）」，不要编造。')

    const userText = dossier
      ? `词条：${query}\n\n《检索资料》（可能有噪声，请甄别，不要照抄）：\n\n${dossier}`
      : `词条：${query}`

    try {
      const stream = llm.stream({
        provider,
        model,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
        signal: abort.signal,
      })
      for await (const chunk of stream) {
        if (chunk.type === 'text-delta') {
          send('delta', { text: chunk.text })
        } else if (chunk.type === 'reasoning-delta') {
          send('reasoning', { text: chunk.text })
        } else if (chunk.type === 'finish') {
          const kind = chunk.reason?.kind
          if (kind === 'error') send('error', { message: chunk.reason.failure?.message ?? '模型返回错误' })
          else if (kind === 'aborted') send('error', { message: '已中止' })
          else send('done', { reason: kind ?? 'stop' })
        }
      }
    } catch (error) {
      send('error', { message: error?.message ?? String(error) })
    }
    if (!res.writableEnded) res.end()
  }

  const route = ctx.webServer.register({
    kind: 'prefix',
    path: '/annals',
    handler: async (req, res) => {
      const url = new URL(req.url ?? '/annals/', 'http://annals.local')
      const path = url.pathname
      try {
        if (path === '/annals') {
          res.writeHead(302, { location: '/annals/' })
          res.end()
          return
        }
        if (path === '/annals/' || path === '/annals/index.html') {
          res.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
          })
          res.end(sendFile('page.html'))
          return
        }
        if (path === '/annals/art/which') {
          const plato = existsSync(join(here, 'art', 'plato-symposium.jpg'))
          json(res, 200, { plato, file: plato ? 'plato-symposium.jpg' : 'reading-homer.jpg' })
          return
        }
        if (path === '/annals/art/background.jpg') {
          const file = existsSync(join(here, 'art', 'plato-symposium.jpg'))
            ? 'plato-symposium.jpg'
            : 'reading-homer.jpg'
          const bytes = readFileSync(join(here, 'art', file))
          res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' })
          res.end(bytes)
          return
        }
        if (path.startsWith('/annals/art/')) {
          const asset = path.slice('/annals/art/'.length)
          if (!/^[A-Za-z0-9._-]+$/.test(asset)) {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
            res.end('not found')
            return
          }
          let bytes
          try {
            bytes = readFileSync(join(here, 'art', asset))
          } catch {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
            res.end('not found')
            return
          }
          const type = asset.endsWith('.png')
            ? 'image/png'
            : asset.endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg'
          res.writeHead(200, { 'content-type': type, 'cache-control': 'public, max-age=86400' })
          res.end(bytes)
          return
        }
        if (path.startsWith('/annals/philosopher/')) {
          res.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
          })
          res.end(sendFile('chat.html'))
          return
        }        if (path === '/annals/chat' && req.method === 'POST') {
          await chat(req, res)
          return
        }
        if (path === '/annals/ask' && req.method === 'POST') {
          await ask(req, res)
          return
        }
        if (path === '/annals/ping') {
          json(res, 200, { ok: true, llm: Boolean(ctx.get('llm')), ...selection() })
          return
        }
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('not found')
      } catch (error) {
        if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
        res.end(String(error?.stack ?? error))
      }
    },
  })

  ctx.effect(() => route, 'annals.routes')
}
