import { useState } from 'react'
import { X, MessageCircle, Coins } from 'lucide-react'

export interface PublicAppConfig {
  whatsapp_number?: string
  whatsapp_group_link?: string
  orange_pay_instructions?: string
  mtn_pay_instructions?: string
  support_group_link?: string
  payment_name?: string
  payment_number?: string
  activation_sla_minutes?: number
  bundles?: Array<{ code: string; pages: number; price_fcfa: number }>
}

interface Props {
  lang: 'en' | 'fr'
  userId: string
  balance: number | null
  config: PublicAppConfig | null
  onClose: () => void
  onRefresh: () => void
}

const DEFAULT_BUNDLES = [
  { code: 'A', pages: 10, price_fcfa: 500 },
  { code: 'B', pages: 30, price_fcfa: 1300 },
  { code: 'C', pages: 100, price_fcfa: 4200 },
]

export function CreditsPanel({ lang, userId, balance, config, onClose, onRefresh }: Props) {
  const bundles = config?.bundles?.length ? config.bundles : DEFAULT_BUNDLES
  const [selected, setSelected] = useState(bundles[0]?.code || 'A')

  const bundle = bundles.find(b => b.code === selected) || bundles[0]
  const message = `Bonjour SnapTex, je veux recharger. User ID: ${userId} | Bundle: ${bundle.code} (${bundle.pages} pages - ${bundle.price_fcfa} FCFA).`

  const whatsappUrl = (() => {
    const link = config?.whatsapp_group_link || config?.whatsapp_number || ''
    if (!link) return ''
    if (link.startsWith('http')) {
      return link.includes('?') ? `${link}&text=${encodeURIComponent(message)}` : `${link}?text=${encodeURIComponent(message)}`
    }
    const digits = link.replace(/[^\d]/g, '')
    return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : ''
  })()

  const fr = lang === 'fr'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#222222] border border-zinc-700 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-600 rounded-lg text-white"><Coins className="w-5 h-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {balance === 0
                  ? (fr ? 'Plus aucun crédit' : 'No credits remaining')
                  : (fr ? 'Vos crédits' : 'Your credits')}
              </h2>
              <p className="text-xs text-zinc-400">
                {fr ? '1 crédit = 1 page · Envoi du reçu de paiement sur WhatsApp' : '1 credit = 1 page · Send payment screenshot on WhatsApp'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="p-3 bg-[#191919] border border-zinc-800 rounded-xl">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">{fr ? 'Solde' : 'Balance'}</div>
            <div className="text-2xl font-bold text-rose-400">{balance ?? '—'}</div>
          </div>
          <div className="p-3 bg-[#191919] border border-zinc-800 rounded-xl">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">{fr ? 'ID utilisateur' : 'User ID'}</div>
            <div className="text-xs font-mono text-zinc-200 break-all mt-1">{userId}</div>
          </div>
        </div>

        {balance === 0 && (
          <p className="text-xs text-zinc-300 bg-rose-950/40 border border-rose-800/50 rounded-lg p-3 mb-5">
            {fr
              ? 'Choisissez un forfait ci-dessous. Le bouton ouvre WhatsApp avec votre identifiant et le forfait déjà écrits : il ne vous reste qu’à joindre la capture de votre paiement Mobile Money. Activation en ~30 min lorsque je suis en ligne.'
              : 'Choose a bundle below. The button opens WhatsApp with your User ID and bundle prefilled — you only need to attach your Mobile Money payment screenshot. Activated within ~30 min when online.'}
          </p>
        )}

        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
          {fr ? 'Choisir un forfait' : 'Choose a bundle'}
        </div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {bundles.map(b => (
            <button
              key={b.code}
              type="button"
              onClick={() => setSelected(b.code)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                b.code === bundle.code
                  ? 'bg-rose-600/20 border-rose-500 text-white'
                  : 'bg-[#191919] border-zinc-700 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <div className="text-sm font-bold">Bundle {b.code}</div>
              <div className="text-xs text-zinc-400">{b.pages} {fr ? 'pages' : 'pages'}</div>
              <div className="text-xs font-semibold text-rose-400 mt-1">{b.price_fcfa} FCFA</div>
            </button>
          ))}
        </div>

        <div className="p-3 bg-[#191919] border border-zinc-800 rounded-xl mb-4">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1">
            {fr ? 'Message prérempli' : 'Prefilled message'}
          </div>
          <div className="text-xs text-zinc-300 break-words">{message}</div>
        </div>

        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            {fr ? 'Demander sur WhatsApp' : 'Request on WhatsApp'}
          </a>
        ) : (
          <p className="text-xs text-amber-400 text-center">
            {fr
              ? 'Numéro WhatsApp non configuré. Ajoutez-le dans le tableau de bord admin.'
              : 'WhatsApp contact not configured yet. Set it in the admin dashboard.'}
          </p>
        )}

        {(config?.orange_pay_instructions || config?.mtn_pay_instructions) && (
          <div className="mt-4 pt-4 border-t border-zinc-800 space-y-2 text-[11px] text-zinc-400">
            {config.orange_pay_instructions && <div><span className="text-zinc-300 font-semibold">Orange Money:</span> {config.orange_pay_instructions}</div>}
            {config.mtn_pay_instructions && <div><span className="text-zinc-300 font-semibold">MTN MoMo:</span> {config.mtn_pay_instructions}</div>}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-[11px] text-zinc-500">
          <button onClick={onRefresh} className="hover:text-zinc-300 underline">
            {fr ? 'Actualiser le solde' : 'Refresh balance'}
          </button>
          {config?.support_group_link && (
            <a href={config.support_group_link} target="_blank" rel="noopener noreferrer" className="hover:text-zinc-300 underline">
              {fr ? 'Groupe support WhatsApp' : 'WhatsApp support group'}
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
