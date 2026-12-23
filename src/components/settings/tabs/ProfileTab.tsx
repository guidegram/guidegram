import React from 'react'
import { LogOut, User } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { SettingsTabProps } from '../types'

const ProfileTab: React.FC<SettingsTabProps> = ({ accounts, onLogoutAccount }) => {
  const { t } = useI18n()

  return (
    <div className="space-y-4 animate-in fade-in duration-100">
      <div className="text-xs font-bold text-gray-200 flex items-center gap-2">
        <User className="w-4 h-4 text-primary-400" />
        <span>
          {t('app.my_profile')} &amp; Connected Accounts ({accounts.length})
        </span>
      </div>

      <div className="space-y-2.5">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-primary-600/20 text-primary-400 border border-primary-500/20 flex items-center justify-center font-bold text-sm shrink-0">
                {(acc.firstName || 'U').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-gray-100 truncate flex items-center gap-1.5">
                  <span>
                    {acc.firstName || 'User'} {acc.lastName || ''}
                  </span>
                  {acc.username && <span className="text-primary-400 font-normal">@{acc.username}</span>}
                </div>
                <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                  {acc.phone || 'No phone'} • ID: {acc.id}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLogoutAccount(acc.id)}
              title="Logout & Delete Session"
              className="px-3 py-1.5 rounded-xl bg-accent-rose/10 hover:bg-accent-rose/20 text-accent-rose text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default ProfileTab
