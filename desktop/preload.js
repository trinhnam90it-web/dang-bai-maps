const { contextBridge, ipcRenderer } = require("electron");

// Chỉ cung cấp 2 hàm cho trang setup/offline nằm trong phần mềm
contextBridge.exposeInMainWorld("desktop", {
  saveServerUrl: (url) => ipcRenderer.invoke("desktop:save-server", url),
  retry: () => ipcRenderer.invoke("desktop:retry"),
});
