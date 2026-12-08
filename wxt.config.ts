import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  imports: false,
  manifest: {
    permissions: ['storage'],
    default_locale: 'en',
    minimum_chrome_version: '114',
    icons: {
      16: '/icon/16.png',
      32: '/icon/32.png',
      48: '/icon/48.png',
      128: '/icon/128.png',
    },
    action: {
      default_title: '__MSG_openViewer__',
      default_icon: { 16: '/icon/16.png', 32: '/icon/32.png' },
    },
    name: '__MSG_extensionName__',
    description: '__MSG_extensionDescription__',
  },
})
