const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('station',{info:()=>ipcRenderer.invoke('station-info'),save:data=>ipcRenderer.invoke('station-save',data),run:value=>ipcRenderer.invoke('station-run',value),test:()=>ipcRenderer.invoke('station-test'),onStatus:fn=>ipcRenderer.on('station-status',(_e,text)=>fn(String(text)))});
