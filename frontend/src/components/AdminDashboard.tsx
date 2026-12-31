import React, { useState, useEffect } from 'react'
import { Shield, LogOut, RefreshCw, Copy, Check, Users, Gift, Settings } from 'lucide-react'
import { API_URL } from '../lib/api'
import type { PublicAppConfig } from './CreditsPanel'

interface AdminUser {
  user_id: string
  email: string | null
  created_at: string | null
  balance: number
  balance_updated_at: string | null
}

interface GiftCode {
  code: string
  credits: number
  max_uses: number
  uses: number
  expires_at: string | null
  active: boolean
  note: string | null
  created_at: string
}

interface Props {
  lang: 'en' | 'fr'
  onToggleLang: () => void
  onExit: () => void
}

const CONFIG_FIELDS: Array<{ key: string; labelEn: string; labelFr: string; placeholder: string }> = [
  { key: 'whatsapp_number', labelEn: 'WhatsApp number (with country code)', labelFr: 'Numéro WhatsApp (avec indicatif)', placeholder: '+2376XXXXXXXX' },
  { key: 'whatsapp_group_link', labelEn: 'WhatsApp group/forum link (optional, overrides number)', labelFr: 'Lien du groupe/forum WhatsApp (optionnel)', placeholder: 'https://chat.whatsapp.com/...' },
  { key: 'support_group_link', labelEn: 'Support WhatsApp group link', labelFr: 'Lien du groupe support WhatsApp', placeholder: 'https://chat.whatsapp.com/...' },
  { key: 'payment_name', labelEn: 'Payment recipient name', labelFr: 'Nom du bénéficiaire du paiement', placeholder: 'Charles ...' },
  { key: 'payment_number', labelEn: 'Payment phone number', labelFr: 'Numéro de paiement', placeholder: '+2376XXXXXXXX' },
  { key: 'orange_pay_instructions', labelEn: 'Orange Money payment code/instructions', labelFr: 'Code / instructions Orange Money', placeholder: 'ORANGE_PAY_CODE_PLACEHOLDER' },
  { key: 'mtn_pay_instructions', labelEn: 'MTN MoMo payment code/instructions', labelFr: 'Code / instructions MTN MoMo', placeholder: 'MTN_PAY_CODE_PLACEHOLDER' },
]

export function AdminDashboard({ lang, onToggleLang, onExit }: Props) {
  const fr = lang === 'fr'
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('snaptex_admin_token'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [tab, setTab] = useState<'users' | 'gifts' | 'config'>('users')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [codes, setCodes] = useState<GiftCode[]>([])
  const [config, setConfig] = useState<PublicAppConfig>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const [grantUserId, setGrantUserId] = useState('')
  const [grantAmount, setGrantAmount] = useState(10)
  const [grantReason, setGrantReason] = useState('manual_activation')
  const [grantNote, setGrantNote] = useState('')

  const [giftCredits, setGiftCredits] = useState(10)
  const [giftMaxUses, setGiftMaxUses] = useState(1)
  const [giftCode, setGiftCode] = useState('')
  const [giftExpires, setGiftExpires] = useState('')
  const [giftNote, setGiftNote] = useState('')

  const authHeaders = (): HeadersInit => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` })

  const api = async (path: string, options: RequestInit = {}) => {
    const res = await fetch(`${API_URL}${path}`, { ...options, headers: { ...authHeaders(), ...(options.headers || {}) } })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`)
    return data
  }

  const loadUsers = async () => {
    const d = await api('/admin/users')
    setUsers(d.users || [])
  }
  const loadCodes = async () => {
    const d = await api('/admin/gift-codes')
    setCodes(d.codes || [])
  }
  const loadConfig = async () => {
    const d = await api('/admin/config')
    setConfig(d.config || {})
  }

  useEffect(() => {
    if (!token) return
    api('/admin/me').then(loadUsers).then(loadCodes).then(loadConfig).catch(() => {
      localStorage.removeItem('snaptex_admin_token')
      setToken(null)
      setLoginError(fr ? 'Session admin expirée.' : 'Admin session expired.')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setLoginError(null)
    try {
      const res = await fetch(`${API_URL}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) throw new Error(d?.detail || 'Login failed')
      localStorage.setItem('snaptex_admin_token', d.admin_token)
      setToken(d.admin_token)
      setPassword('')
    } catch (err: any) {
      setLoginError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('snaptex_admin_token')
    setToken(null)
    onExit()
  }

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setNotice(null)
    try {
      const d = await api('/admin/grant-credits', {
        method: 'POST',
        body: JSON.stringify({
          user_id: grantUserId,
          amount: Number(grantAmount),
          reason: grantReason,
          note: grantNote || null,
        }),
      })
      setNotice(fr ? `Crédits activés. Nouveau solde : ${d.balance_after}` : `Credits granted. New balance: ${d.balance_after}`)
      setGrantNote('')
      await loadUsers()
    } catch (err: any) {
      setNotice(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setNotice(null)
    try {
      await api('/admin/gift-codes', {
        method: 'POST',
        body: JSON.stringify({
          code: giftCode || null,
          credits: Number(giftCredits),
          max_uses: Number(giftMaxUses),
          expires_at: giftExpires || null,
          note: giftNote || null,
        }),
      })
      setGiftCode(''); setGiftNote(''); setGiftExpires('')
      setNotice(fr ? 'Lien cadeau créé.' : 'Gift link created.')
      await loadCodes()
    } catch (err: any) {
      setNotice(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setNotice(null)
    try {
      await api('/admin/config', { method: 'PUT', body: JSON.stringify({ config }) })
      setNotice(fr ? 'Configuration enregistrée.' : 'Configuration saved.')
    } catch (err: any) {
      setNotice(err.message)
    } finally {
      setBusy(false)
    }
  }

  const copyLink = (code: string) => {
    const url = `${window.location.origin}/?redeem=${encodeURIComponent(code)}`
    navigator.clipboard.writeText(url)
    setCopied(code)
    setTimeout(() => setCopied(null), 2000)
  }

  if (!token) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#191919] px-4">
        <div className="w-full max-w-md p-8 bg-[#222222] border border-zinc-800 rounded-2xl shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-rose-600 rounded-lg text-white"><Shield className="w-6 h-6" /></div>
              <h1 className="text-xl font-bold text-white">{fr ? 'Administration SnapTex' : 'SnapTex Admin'}</h1>
            </div>
            <button onClick={onToggleLang} className="text-xs text-zinc-400 hover:text-white border border-zinc-700 rounded px-2 py-1">
              {lang.toUpperCase()}
            </button>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">{fr ? 'E-mail admin' : 'Admin email'}</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#191919] border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-rose-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                {fr ? 'Mot de passe admin (spécial)' : 'Special admin password'}
              </label>
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#191919] border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-rose-500" />
            </div>
            {loginError && <p className="text-xs text-rose-400">{loginError}</p>}
            <button type="submit" disabled={busy}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded-lg transition-colors">
              {fr ? 'Connexion admin' : 'Admin sign in'}
            </button>
          </form>
          <div className="mt-5 text-center">
            <button onClick={logout} className="text-xs text-zinc-400 hover:text-white underline">
              {fr ? 'Retour à la connexion compte' : 'Back to account login'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#191919] text-zinc-200 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-600 rounded-lg text-white"><Shield className="w-5 h-5" /></div>
            <div>
              <h1 className="text-xl font-bold text-white">{fr ? 'Administration SnapTex' : 'SnapTex Admin'}</h1>
              <div className="text-xs text-zinc-500">{email || 'admin'}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { loadUsers(); loadCodes(); loadConfig(); }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs">
              <RefreshCw className="w-3.5 h-3.5" /> {fr ? 'Actualiser' : 'Refresh'}
            </button>
            <button onClick={onToggleLang} className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs">{lang.toUpperCase()}</button>
            <button onClick={logout} className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-rose-600 rounded-lg text-xs">
              <LogOut className="w-3.5 h-3.5" /> {fr ? 'Déconnexion' : 'Sign out'}
            </button>
          </div>
        </div>

        <div className="flex gap-2 mb-5">
          {(['users', 'gifts', 'config'] as const).map(k => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === k ? 'bg-rose-600 text-white' : 'bg-[#222222] text-zinc-400 hover:text-white'
              }`}>
              {k === 'users' && <Users className="w-3.5 h-3.5" />}
              {k === 'gifts' && <Gift className="w-3.5 h-3.5" />}
              {k === 'config' && <Settings className="w-3.5 h-3.5" />}
              {k === 'users' ? (fr ? 'Utilisateurs & crédits' : 'Users & credits')
                : k === 'gifts' ? (fr ? 'Liens cadeaux' : 'Gift links')
                : (fr ? 'Configuration' : 'Config')}
            </button>
          ))}
        </div>

        {notice && <div className="mb-4 p-3 rounded-lg bg-zinc-800 border border-zinc-700 text-xs text-rose-300">{notice}</div>}

        {tab === 'users' && (
          <div className="space-y-5">
            <form onSubmit={handleGrant} className="p-5 bg-[#222222] border border-zinc-800 rounded-xl space-y-3">
              <h2 className="text-sm font-bold text-white">{fr ? 'Activer un forfait (crédits)' : 'Activate a bundle (grant credits)'}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'ID utilisateur' : 'User ID'}</label>
                  <input required value={grantUserId} onChange={e => setGrantUserId(e.target.value)}
                    placeholder="uuid" className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Crédits à ajouter' : 'Credits to add'}</label>
                  <input required type="number" value={grantAmount} onChange={e => setGrantAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Raison' : 'Reason'}</label>
                  <input value={grantReason} onChange={e => setGrantReason(e.target.value)}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Note (réf. paiement / capture)' : 'Note (payment ref / screenshot)'}</label>
                  <input value={grantNote} onChange={e => setGrantNote(e.target.value)}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[10, 30, 100].map(n => (
                  <button key={n} type="button" onClick={() => setGrantAmount(n)}
                    className="px-3 py-1 bg-zinc-800 hover:bg-rose-600 rounded text-xs">
                    {fr ? `Forfait ${n === 10 ? 'A' : n === 30 ? 'B' : 'C'} (+${n})` : `Bundle ${n === 10 ? 'A' : n === 30 ? 'B' : 'C'} (+${n})`}
                  </button>
                ))}
                <button type="submit" disabled={busy} className="ml-auto px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-xs font-semibold text-white">
                  {fr ? 'Activer' : 'Grant credits'}
                </button>
              </div>
            </form>

            <div className="bg-[#222222] border border-zinc-800 rounded-xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#1b1b1b] text-zinc-500 uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">{fr ? 'E-mail' : 'Email'}</th>
                    <th className="text-left p-3">User ID</th>
                    <th className="text-right p-3">{fr ? 'Crédits' : 'Credits'}</th>
                    <th className="text-left p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.user_id} className="border-t border-zinc-800">
                      <td className="p-3 text-zinc-200">{u.email || '—'}</td>
                      <td className="p-3 font-mono text-[10px] text-zinc-500 break-all">{u.user_id}</td>
                      <td className="p-3 text-right font-bold text-rose-400">{u.balance}</td>
                      <td className="p-3 text-right">
                        <button onClick={() => setGrantUserId(u.user_id)} className="text-zinc-400 hover:text-white underline">
                          {fr ? 'Recharger' : 'Grant'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-zinc-500">{fr ? 'Aucun utilisateur.' : 'No users.'}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'gifts' && (
          <div className="space-y-5">
            <form onSubmit={handleCreateGift} className="p-5 bg-[#222222] border border-zinc-800 rounded-xl space-y-3">
              <h2 className="text-sm font-bold text-white">{fr ? 'Générer un lien cadeau / promo' : 'Create a gift / promo link'}</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Code (auto si vide)' : 'Code (auto if blank)'}</label>
                  <input value={giftCode} onChange={e => setGiftCode(e.target.value.toUpperCase())}
                    placeholder="TESTER-ADA10" className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Crédits' : 'Credits'}</label>
                  <input required type="number" min={1} value={giftCredits} onChange={e => setGiftCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Utilisations max' : 'Max redemptions'}</label>
                  <input required type="number" min={1} value={giftMaxUses} onChange={e => setGiftMaxUses(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Expiration (optionnelle)' : 'Expiry (optional)'}</label>
                  <input type="datetime-local" value={giftExpires} onChange={e => setGiftExpires(e.target.value)}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? 'Note' : 'Note'}</label>
                  <input value={giftNote} onChange={e => setGiftNote(e.target.value)}
                    placeholder={fr ? 'ex. 5 testeurs pilotes' : 'e.g. 5 pilot testers'}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white" />
                </div>
              </div>
              <button type="submit" disabled={busy} className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-xs font-semibold text-white">
                {fr ? 'Créer le lien' : 'Create link'}
              </button>
            </form>

            <div className="bg-[#222222] border border-zinc-800 rounded-xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#1b1b1b] text-zinc-500 uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">Code</th>
                    <th className="text-right p-3">{fr ? 'Crédits' : 'Credits'}</th>
                    <th className="text-right p-3">{fr ? 'Utilisations' : 'Uses'}</th>
                    <th className="text-left p-3">{fr ? 'Note' : 'Note'}</th>
                    <th className="text-right p-3">{fr ? 'Lien' : 'Link'}</th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map(c => (
                    <tr key={c.code} className="border-t border-zinc-800">
                      <td className="p-3 font-mono text-rose-300">{c.code}</td>
                      <td className="p-3 text-right">{c.credits}</td>
                      <td className="p-3 text-right">{c.uses} / {c.max_uses}</td>
                      <td className="p-3 text-zinc-400">{c.note || '—'}</td>
                      <td className="p-3 text-right">
                        <button onClick={() => copyLink(c.code)} className="inline-flex items-center gap-1 text-zinc-300 hover:text-white underline">
                          {copied === c.code ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copied === c.code ? (fr ? 'Copié' : 'Copied') : (fr ? 'Copier' : 'Copy')}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {codes.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-zinc-500">{fr ? 'Aucun lien cadeau.' : 'No gift links.'}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'config' && (
          <form onSubmit={handleSaveConfig} className="p-5 bg-[#222222] border border-zinc-800 rounded-xl space-y-4">
            <h2 className="text-sm font-bold text-white">
              {fr ? 'Vos coordonnées & instructions (éditables)' : 'Your contact & payment instructions (editable)'}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {CONFIG_FIELDS.map(f => (
                <div key={f.key}>
                  <label className="block text-[11px] text-zinc-400 mb-1">{fr ? f.labelFr : f.labelEn}</label>
                  <input
                    value={String(config[f.key as keyof PublicAppConfig] ?? '')}
                    onChange={e => setConfig(prev => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className="w-full px-3 py-2 bg-[#191919] border border-zinc-700 rounded-lg text-xs text-white"
                  />
                </div>
              ))}
            </div>
            <button type="submit" disabled={busy} className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-xs font-semibold text-white">
              {fr ? 'Enregistrer' : 'Save'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
