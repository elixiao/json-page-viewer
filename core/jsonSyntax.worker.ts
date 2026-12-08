import { scanJsonSyntax } from './jsonSyntax'

self.addEventListener('message', (event: MessageEvent<string>) => {
  const model = scanJsonSyntax(event.data)
  self.postMessage(model, {
    transfer: [model.lineStarts.buffer, model.tokens.buffer],
  })
})
