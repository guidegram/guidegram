import React, { useState } from 'react'

export const AdvancedSystemIntegrationSection: React.FC = () => {
  const [showChatNameInTitle, setShowChatNameInTitle] = useState(true)
  const [showActiveAccountInTitle, setShowActiveAccountInTitle] = useState(true)
  const [totalUnreadCountInTitle, setTotalUnreadCountInTitle] = useState(true)
  const [useSystemWindowFrame, setUseSystemWindowFrame] = useState(true)

  const [showTrayIcon, setShowTrayIcon] = useState(true)
  const [showTaskbarIcon, setShowTaskbarIcon] = useState(true)
  const [useMonochromeIcon, setUseMonochromeIcon] = useState(true)
  const [launchAtStartup, setLaunchAtStartup] = useState(true)
  const [launchMinimized, setLaunchMinimized] = useState(false)

  const titleBarOptions = [
    { label: 'Show chat name', checked: showChatNameInTitle, onChange: setShowChatNameInTitle },
    { label: 'Show active account', checked: showActiveAccountInTitle, onChange: setShowActiveAccountInTitle },
    { label: 'Total unread count', checked: totalUnreadCountInTitle, onChange: setTotalUnreadCountInTitle },
    { label: 'Use system window frame', checked: useSystemWindowFrame, onChange: setUseSystemWindowFrame },
  ]

  const systemOptions = [
    { label: 'Show tray icon', checked: showTrayIcon, onChange: setShowTrayIcon },
    { label: 'Show taskbar icon', checked: showTaskbarIcon, onChange: setShowTaskbarIcon },
    { label: 'Use monochrome icon', checked: useMonochromeIcon, onChange: setUseMonochromeIcon },
    { label: 'Launch Telegram when system starts', checked: launchAtStartup, onChange: setLaunchAtStartup },
    { label: 'Launch minimized', checked: launchMinimized, onChange: setLaunchMinimized },
  ]

  return (
    <>
      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">Window title bar</div>
        {titleBarOptions.map((opt) => (
          <label key={opt.label} className="flex items-center gap-2.5 px-2 py-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={opt.checked}
              onChange={(e) => opt.onChange(e.target.checked)}
              className="rounded bg-dark-900 border-white/10 text-primary-500 focus:ring-0 cursor-pointer"
            />
            <span className="text-xs text-gray-200">{opt.label}</span>
          </label>
        ))}
      </div>

      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">System integration</div>
        {systemOptions.map((opt) => (
          <label key={opt.label} className="flex items-center gap-2.5 px-2 py-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={opt.checked}
              onChange={(e) => opt.onChange(e.target.checked)}
              className="rounded bg-dark-900 border-white/10 text-primary-500 focus:ring-0 cursor-pointer"
            />
            <span className="text-xs text-gray-200">{opt.label}</span>
          </label>
        ))}
      </div>
    </>
  )
}
