import { createApp } from './app.ts'
import { loadConfig } from './core/config.ts'

const config = loadConfig()
const app = await createApp(config)

app.http.listen(config.PORT, () => console.warn(`MusicSpace server on ${config.SERVER_URL}`))
app.startTimers()

let isStopping = false
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (isStopping) return
    isStopping = true
    app.close().then(
      () => process.exit(0),
      () => process.exit(1),
    )
  })
}
