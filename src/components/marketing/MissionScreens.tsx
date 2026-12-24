import Image from "next/image"
import { Check, Gift, Star } from "lucide-react"

// Static illustrations of the app for the landing page. Labels match the real
// screens, so update these if the new-Mission form, MarkDoneButton, ApprovalCard
// or RedeemButton change. The child and values are examples, not real data.

const frame = "w-full max-w-[320px] rounded-[2rem] p-4 text-left shadow-xl"

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-xs font-bold text-slate-600">{label}</span>
      <span className="mt-1 block rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900">
        {value}
      </span>
    </div>
  )
}

// The picture a child attaches as proof; the real approval card shows it too.
function FinishedPhoto({ className }: { className: string }) {
  return (
    <Image
      src="/marketing/finished-shelf.jpg"
      alt=""
      width={880}
      height={550}
      sizes="290px"
      className={`w-full rounded-2xl border border-slate-200 object-cover ${className}`}
    />
  )
}

export function NewMissionScreen() {
  return (
    <div
      role="img"
      aria-label="Example parent screen: adding a Mission called Wipe the bookshelf, worth 10 Credits and 20 XP, with a photo required"
      className={`${frame} space-y-3 border border-slate-200 bg-white`}
    >
      <span className="block text-lg font-black text-slate-900">Add a Mission</span>
      <Field label="Mission name" value="Wipe the bookshelf" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Credit reward" value="10" />
        <Field label="XP reward" value="20" />
      </div>
      <span className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-900">
        <span className="flex size-5 items-center justify-center rounded bg-violet-700 text-white">
          <Check className="size-3.5" />
        </span>
        Require Mission Photo
      </span>
      <span className="block rounded-xl bg-violet-700 py-3 text-center text-sm font-black text-white">Add Mission</span>
    </div>
  )
}

export function KidMissionScreen() {
  return (
    <div
      role="img"
      aria-label="Example child screen: Maya has 40 Credits, attaches a picture of the clean bookshelf and sends the Mission to a parent to check"
      className={`${frame} bg-indigo-950 text-white`}
    >
      <div className="flex items-center justify-between">
        <span className="text-lg font-black">Hey, Maya!</span>
        <span className="flex items-center gap-1 rounded-full bg-amber-300 px-3 py-1 text-sm font-black text-slate-900">
          <Star className="size-4 fill-current" /> 40
        </span>
      </div>
      <div className="mt-4 rounded-3xl bg-white p-4 text-slate-900">
        <span className="block text-base font-black">Wipe the bookshelf</span>
        <span className="mt-1 block text-xs font-bold text-slate-600">10 Credits, 20 XP</span>
        <ul className="mt-3 space-y-2 text-sm font-bold">
          {["Dust every shelf", "Put things back"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full bg-emerald-700 text-white">
                <Check className="size-3.5" />
              </span>
              {item}
            </li>
          ))}
        </ul>
        <FinishedPhoto className="mt-3 h-32" />
        <span className="mt-4 block rounded-2xl bg-emerald-700 py-3 text-center text-sm font-black text-white shadow-[0_4px_0_#064e3b]">
          Send for Check
        </span>
      </div>
    </div>
  )
}

export function ApprovalScreen({ className = "" }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Example parent screen: Maya's Wipe the bookshelf Mission with a picture of the finished job, and Approve Mission and Needs More Work buttons"
      className={`${frame} border border-slate-200 bg-white ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100">
          <Star className="size-6 fill-amber-500 text-amber-500" />
        </span>
        <span>
          <span className="block text-sm font-black text-slate-950">Maya</span>
          <span className="block text-base font-black text-slate-900">Wipe the bookshelf</span>
          <span className="block text-xs font-bold text-slate-600">10 Credits, 20 XP, Cleaning</span>
        </span>
      </div>
      <FinishedPhoto className="mt-3 h-24" />
      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-black">
        <span className="rounded-xl bg-emerald-700 py-3 text-white">Approve Mission</span>
        <span className="rounded-xl border-2 border-rose-200 py-2.5 text-rose-700">Needs More Work</span>
      </div>
    </div>
  )
}

export function RewardScreen({ className = "" }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Example child screen: Maya now has 50 Credits and can get the Family game night Reward"
      className={`${frame} bg-indigo-950 text-white ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-violet-700">
          <Gift className="size-6" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-black">Family game night</span>
          <span className="block text-xs font-bold text-indigo-200">50 Credits</span>
        </span>
        <span className="shrink-0 whitespace-nowrap rounded-2xl bg-amber-300 px-3 py-2 text-sm font-black text-slate-900">Get it!</span>
      </div>
    </div>
  )
}
