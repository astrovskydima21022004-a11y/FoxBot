const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('foxbot', {
  status: () => ipcRenderer.invoke('bot:status'),
  hasToken: () => ipcRenderer.invoke('bot:token:has'),
  saveToken: token => ipcRenderer.invoke('bot:token:save', token),
  clearToken: () => ipcRenderer.invoke('bot:token:clear'),
  getRemoteConfig: () => ipcRenderer.invoke('remote:config:get'),
  saveRemoteConfig: config => ipcRenderer.invoke('remote:config:save', config),
  clearRemoteConfig: () => ipcRenderer.invoke('remote:config:clear'),
  start: () => ipcRenderer.invoke('bot:start'),
  stop: () => ipcRenderer.invoke('bot:stop'),
  restart: () => ipcRenderer.invoke('app:restart-bot'),
  refresh: () => ipcRenderer.invoke('bot:refresh'),
  selectGuild: guildId => ipcRenderer.invoke('bot:guild:select', guildId),
  toggleRole: payload => ipcRenderer.invoke('bot:role:toggle', payload),
  openExternal: url => ipcRenderer.invoke('app:open-external', url),
  approveApplication: id => ipcRenderer.invoke('apps:approve', id),
  rejectApplication: id => ipcRenderer.invoke('apps:reject', id),
  saveApplicationConfig: config => ipcRenderer.invoke('apps:save-config', config),
  publishApplicationPanel: () => ipcRenderer.invoke('apps:publish-panel'),
  publishReportPanel: () => ipcRenderer.invoke('reports:publish-panel'),
  sendReportDigest: () => ipcRenderer.invoke('reports:send-digest'),
  sendAnnouncement: payload => ipcRenderer.invoke('ann:send', payload),
  getStats: () => ipcRenderer.invoke('stats:get'),
  submitHire: payload => ipcRenderer.invoke('hires:send', payload),
  getHires: () => ipcRenderer.invoke('hires:get'),
  getHireConfig: () => ipcRenderer.invoke('hires:config:get'),
  saveHireConfig: config => ipcRenderer.invoke('hires:config:save', config),
  publishHirePanel: () => ipcRenderer.invoke('hires:panel:publish'),
  getDepartmentConfig: () => ipcRenderer.invoke('departments:config:get'),
  saveDepartmentConfig: config => ipcRenderer.invoke('departments:config:save', config),
  publishDepartmentPanel: () => ipcRenderer.invoke('departments:panel:publish'),
  getPromotions: () => ipcRenderer.invoke('promotions:get'),
  getPromotionScreenshot: id => ipcRenderer.invoke('promotions:screenshot', id),
  decidePromotion: (id, decision) => ipcRenderer.invoke('promotions:decide', id, decision),
  publishPromotionPanel: () => ipcRenderer.invoke('promotions:panel:publish'),
  getAntiLeak: () => ipcRenderer.invoke('antileak:get'),
  saveAntiLeak: config => ipcRenderer.invoke('antileak:config:save', config),
  clearAntiLeakWarnings: () => ipcRenderer.invoke('antileak:clear'),
  getReportRoot: () => ipcRenderer.invoke('reports:root:get'),
  pickReportRoot: () => ipcRenderer.invoke('reports:root:pick'),
  generateReport: payload => ipcRenderer.invoke('reports:generate', payload),
  openPath: target => ipcRenderer.invoke('reports:open-path', target),
  deleteReport: id => ipcRenderer.invoke('reports:delete', id),
  publishMyStatsPanel: () => ipcRenderer.invoke('mystats:panel:publish'),
  getActivity: () => ipcRenderer.invoke('activity:get'),
  getActivityImage: id => ipcRenderer.invoke('activity:image', id),
  deleteActivity: id => ipcRenderer.invoke('activity:delete', id),
  publishActivityPanel: () => ipcRenderer.invoke('activity:panel:publish'),
  getPremiums: week => ipcRenderer.invoke('premiums:get', week ?? 0),
  savePremiumConfig: config => ipcRenderer.invoke('premiums:config:save', config),
  setPremiumAdjustment: payload => ipcRenderer.invoke('premiums:adjust', payload),
  publishPremiumPanel: () => ipcRenderer.invoke('premiums:panel:publish'),
  payPremium: payload => ipcRenderer.invoke('premiums:pay', payload),
  winMinimize: () => ipcRenderer.invoke('win:minimize'),
  winToggleMaximize: () => ipcRenderer.invoke('win:toggle-maximize'),
  winClose: () => ipcRenderer.invoke('win:close'),
  onState: callback => {
    const handler = (_event, state) => callback(state)
    ipcRenderer.on('bot:state', handler)
    return () => ipcRenderer.removeListener('bot:state', handler)
  },
  onError: callback => {
    const handler = (_event, message) => callback(message)
    ipcRenderer.on('bot:error', handler)
    return () => ipcRenderer.removeListener('bot:error', handler)
  }
})
