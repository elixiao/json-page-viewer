import { browser } from 'wxt/browser'
import { defineBackground } from 'wxt/utils/define-background'
import { handleSyntaxRequest } from '../platform/extensionSyntax'

export default defineBackground(() => {
  browser.action.onClicked.addListener(() => {
    void browser.tabs.create({ url: browser.runtime.getURL('/viewer.html') })
  })
  browser.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== browser.runtime.id) return
    const reply = handleSyntaxRequest(message)
    if (reply) respond(reply)
  })
})
