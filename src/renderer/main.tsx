import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles/globals.css'

const rootEl = document.getElementById('root')
if (!rootEl) {
  document.body.innerHTML = '<div style="color:red;padding:20px">ROOT ELEMENT NOT FOUND</div>'
} else {
  try {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    )
  } catch (err) {
    document.body.innerHTML = `<div style="color:red;padding:20px;font-family:monospace">
      <h2>React Error</h2>
      <pre>${String(err)}</pre>
    </div>`
  }
}
