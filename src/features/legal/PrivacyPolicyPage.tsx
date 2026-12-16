import { ArrowLeft, BellRing, Cloud, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/ui/BrandLogo';

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] px-4 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-10 h-10 shrink-0" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--text)]">
                Hisaably Privacy Policy
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Last updated: December 14, 2026 · Package: com.ibrahimcowke.hisaably
              </p>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Open App
          </Link>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 space-y-6 text-sm text-[var(--text-secondary)] leading-relaxed shadow-xs">
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-[var(--text)]">
              <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
              1. Local-First Privacy
            </h2>
            <p>
              Hisaably is a personal &amp; business cashbook designed to work offline. Your cashbooks, transactions, wallets, budgets, savings goals, IOUs, custom categories, and Recycle Bin are stored locally on your device. We never sell your data or share it with advertisers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-[var(--text)]">
              <BellRing className="w-4 h-4 text-[var(--primary)]" />
              2. Android Notification Access Disclosure
            </h2>
            <p>
              If you explicitly enable <strong>Notification Access</strong> on Android, Hisaably uses <code>NotificationListenerService</code> solely to detect incoming and outgoing transaction alerts from <strong>four</strong> financial sources:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text)]">
              <li>Salaam Bank</li>
              <li>EVC Plus (sender 192)</li>
              <li>e-Dahab</li>
              <li>JEEB (sender 898)</li>
            </ul>
            <p>
              All other SMS, OTPs, personal chats, and unrelated notifications are immediately ignored. Matched alerts remain <strong>strictly on your device</strong> and are always shown to you for review before being saved to your ledger. You can revoke Notification Access at any time in Android Settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-[var(--text)]">
              <Cloud className="w-4 h-4 text-[var(--primary)]" />
              3. Google Sign-In &amp; Cloud Sync
            </h2>
            <p>
              Google Sign-In is optional. If you sign in with Google, we store your display name, email address, and encrypted-in-transit cashbook backup in Firebase Firestore under your private user ID so you can sync across your phone and desktop. Other users cannot view or access your records.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-[var(--text)]">
              <Sparkles className="w-4 h-4 text-[var(--primary)]" />
              4. AI Financial Assistant (Google Gemini)
            </h2>
            <p>
              When you choose to use Ask Finance AI, AI Quick Entry, or Receipt Scanning, only the prompt, receipt image, or aggregated cashbook summary needed to fulfill your request is sent to Google Gemini. Your data is never used for third-party advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 font-display font-bold text-base text-[var(--text)]">
              <Trash2 className="w-4 h-4 text-[var(--danger)]" />
              5. Account &amp; Data Deletion
            </h2>
            <p>
              You have full control over your data at all times:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Export all records anytime (CSV, Excel, JSON, PDF) from Transactions or Settings.</li>
              <li>Delete individual records (kept for 30 days in the Recycle Bin) or empty the Recycle Bin immediately.</li>
              <li>
                Delete your entire cloud backup and local workspace directly inside the app via{' '}
                <strong>Settings → Account &amp; Security → Delete Account &amp; Data</strong>.
              </li>
              <li>
                To request manual deletion by email, contact the developer below with the Gmail address associated with your account.
              </li>
            </ul>
          </section>

          <section className="pt-4 border-t border-[var(--border)] space-y-1">
            <h2 className="font-display font-bold text-sm text-[var(--text)]">
              Developer &amp; Contact
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              <strong>Ibrahim Ahmed Hassan</strong> · Creator &amp; Lead Developer, Hisaably
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Email: <a href="mailto:ibrahimcowke@gmail.com" className="text-[var(--primary)] hover:underline">ibrahimcowke@gmail.com</a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
