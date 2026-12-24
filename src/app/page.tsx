import Link from "next/link"
import Image from "next/image"
import { Gift, ListChecks, ShieldCheck, Star } from "lucide-react"
import { ApprovalScreen, KidMissionScreen, NewMissionScreen, RewardScreen } from "@/components/marketing/MissionScreens"
import { LANDING_FAQS, SUPPORT_EMAIL } from "@/lib/faq"

const TRIAL_TERMS =
  "Free for 30 days, then $6/month. Card required. Cancel anytime in your account settings."

const textLink =
  "inline-flex min-h-11 items-center rounded font-bold text-slate-600 underline-offset-4 hover:text-violet-700 hover:underline focus-visible:outline-2 focus-visible:outline-violet-600 active:text-violet-900"

const primaryCta =
  "inline-flex min-h-11 items-center justify-center rounded-2xl bg-violet-700 font-black text-white shadow-[0_5px_0_#4c1d95] transition-all duration-200 hover:translate-y-[2px] hover:bg-violet-800 hover:shadow-[0_3px_0_#4c1d95] active:translate-y-[4px] active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-900"

const sectionTitle = "text-3xl font-black tracking-tight text-slate-900 md:text-4xl"

const moments = [
  {
    title: "You set the Mission",
    desc: "Start from a template or write your own. Choose Credits, XP and a schedule, add a checklist and require a photo if you want proof.",
    panel: "bg-violet-100",
    visual: <NewMissionScreen />,
  },
  {
    title: "Maya does it",
    desc: "Maya signs in with your family code and a PIN, ticks off the checklist, takes a picture of the finished job and sends it to you.",
    panel: "bg-amber-100",
    visual: <KidMissionScreen />,
  },
  {
    title: "You approve, Maya redeems",
    desc: "See the picture, then approve or send it back with a reason. Approval adds Credits and XP, grows Maya's streak and moves Maya closer to a Reward goal.",
    panel: "bg-emerald-100",
    visual: (
      <div className="flex w-full flex-col items-center">
        <ApprovalScreen />
        <Image
          src="/marketing/reward-family-boardgame.jpg"
          alt="Two parents and a young child playing a tile game on the bedroom floor"
          width={868}
          height={1300}
          sizes="(min-width: 768px) 320px, 90vw"
          className="mt-4 aspect-square w-full max-w-[320px] rounded-[2rem] object-cover object-[center_75%]"
        />
        <RewardScreen className="relative -mt-10" />
      </div>
    ),
  },
]

const features = [
  { icon: ListChecks, title: "Missions", desc: "Turn chores into clear tasks with checklists, schedules and photo proof, and let streaks and badges keep your child coming back." },
  { icon: Gift, title: "Rewards", desc: "You choose the Rewards and their price in Credits, and your child picks one as a goal to save for." },
  { icon: ShieldCheck, title: "Parent Controls", desc: "Check the photo and approve or send it back, because your child earns no Credits and redeems no Reward until you say yes." },
]

const steps = [
  { title: "Create your family", desc: "Sign up as a parent and add your children. They do not need an email address." },
  { title: "Assign Missions", desc: "Pick the chores and what each one is worth." },
  { title: "Approve and reward", desc: "Check the work and any photo, award Credits and let your child redeem." },
]

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white">
      <header className="bg-violet-50">
        <nav aria-label="Account" className="flex justify-end gap-5 px-4 text-sm sm:hidden">
          <Link href="/login" className={textLink}>Parent Login</Link>
          <Link href="/kids" prefetch={false} className={textLink}>Kid Login</Link>
        </nav>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-2xl bg-violet-700 shadow-[0_4px_0_#4c1d95]">
              <Star className="size-5 fill-amber-300 text-amber-300" aria-hidden="true" />
            </div>
            <span className="text-xl font-black tracking-tight text-violet-800">Kids Xtra</span>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <Link href="#see-how" className={`${textLink} max-md:hidden`}>How it works</Link>
            <Link href="#faq" className={`${textLink} max-md:hidden`}>FAQ</Link>
            <Link href="/login" className={`${textLink} max-sm:hidden`}>Parent Login</Link>
            <Link href="/kids" prefetch={false} className={`${textLink} max-sm:hidden`}>Kid Login</Link>
            <Link href="/signup" className={`px-4 text-sm ${primaryCta}`}>Start free month</Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-violet-50 pb-16 pt-8 md:pb-24 md:pt-14">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 md:grid-cols-[1.1fr_1fr]">
            <div>
              <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-slate-900 md:text-6xl">
                Turn chores into Missions your kids actually do.
              </h1>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-700">
                Parent-approved chore and rewards app for kids 6-10. No real money.
              </p>
              <Link href="/signup" className={`mt-6 w-full px-10 py-4 text-lg sm:w-auto ${primaryCta}`}>
                Start free month
              </Link>
              <p className="mt-4 max-w-md text-sm font-medium text-slate-700">{TRIAL_TERMS}</p>
              <p className="mt-4 max-w-md rounded-2xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-950">
                Founding families: the first 200 pay $6/month for as long as they stay subscribed (later families pay $9).{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">Email us</a> to get a reply within one business day and help choose what we build next.
              </p>
              {/* TODO: add real testimonials here, only with each parent's written permission. */}
            </div>
            <div className="flex flex-col items-center">
              <Image
                src="/marketing/mission-cleanup.jpg"
                alt="A child smiling while wiping a wooden bookshelf in a bedroom"
                width={1880}
                height={1253}
                sizes="(min-width: 768px) 460px, 100vw"
                loading="eager"
                fetchPriority="high"
                className="aspect-[4/5] w-full rounded-[2.5rem] object-cover object-[35%_center]"
              />
              <ApprovalScreen className="relative -mt-16 md:-ml-16" />
            </div>
          </div>
        </section>

        <section id="see-how" aria-labelledby="see-how-title" className="py-16 md:py-24">
          <div className="mx-auto max-w-5xl px-4">
            <h2 id="see-how-title" className={`${sectionTitle} text-center`}>See how it works</h2>
            <p className="mx-auto mt-3 max-w-md text-center text-lg text-slate-700">
              Follow one Mission from your phone to your child&apos;s and back again. Meet Maya, our example kid.
            </p>
            <ol className="mt-12 space-y-14 md:space-y-20">
              {moments.map((moment, index) => (
                <li key={moment.title} className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
                  <div className={index % 2 === 1 ? "md:order-2" : undefined}>
                    <span className="flex size-11 items-center justify-center rounded-full bg-slate-900 text-lg font-black text-white">
                      {index + 1}
                    </span>
                    <h3 className="mt-4 text-2xl font-black text-slate-900">{moment.title}</h3>
                    <p className="mt-2 max-w-sm text-lg leading-relaxed text-slate-700">{moment.desc}</p>
                  </div>
                  <div className={`flex justify-center rounded-[2.5rem] px-4 py-8 ${moment.panel}`}>{moment.visual}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="control-title" className="bg-violet-50 py-16 md:py-24">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 md:grid-cols-2">
            <Image
              src="/marketing/parent-control-asian.jpg"
              alt="A parent laughing on the sofa with two young children"
              width={1880}
              height={1253}
              sizes="(min-width: 768px) 480px, 100vw"
              className="aspect-[4/3] w-full rounded-[2.5rem] object-cover"
            />
            <div>
              <h2 id="control-title" className={sectionTitle}>You stay in charge</h2>
              <ul className="mt-8 space-y-6">
                {features.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-4">
                    <Icon className="mt-1 size-7 shrink-0 text-violet-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-xl font-black text-slate-900">{title}</h3>
                      <p className="mt-1 leading-relaxed text-slate-700">{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-8 border-l-4 border-amber-400 pl-4 text-lg font-bold text-slate-900">
                Not a banking app: no cards, no real money. Just habits and rewards you control.
              </p>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="py-16 md:py-24">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className={`${sectionTitle} text-center`}>How it works</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map((step, index) => (
                <li key={step.title} className="border-t-4 border-violet-700 pt-4">
                  <h3 className="text-xl font-black text-slate-900">
                    {index + 1}. {step.title}
                  </h3>
                  <p className="mt-2 text-slate-700">{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="faq" className="bg-slate-50 py-16 md:py-24">
          <div className="mx-auto max-w-2xl px-4">
            <h2 className={`${sectionTitle} text-center`}>Parent questions</h2>
            <div className="mt-8 space-y-3">
              {LANDING_FAQS.map(({ question, answer }) => (
                <details key={question} className="group rounded-2xl border-2 border-slate-200 bg-white">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-4 font-black text-slate-800 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600 active:bg-violet-100 [&::-webkit-details-marker]:hidden">
                    {question}
                    <span aria-hidden="true" className="text-xl text-violet-700 group-open:rotate-45">+</span>
                  </summary>
                  <p className="px-4 pb-4 leading-relaxed text-slate-700">{answer}</p>
                </details>
              ))}
            </div>
            <p className="mt-6 text-center">
              <Link href="/faq" className={textLink}>More help and answers</Link>
            </p>
          </div>
        </section>

        <section className="bg-violet-800 py-16 text-center text-white md:py-24">
          <div className="mx-auto max-w-3xl px-4">
            <Image
              src="/marketing/chore-dishes.jpg"
              alt="A boy washing a plate at the kitchen sink while his dad watches and smiles"
              width={1880}
              height={1253}
              sizes="(min-width: 768px) 736px, 100vw"
              className="aspect-[16/10] w-full rounded-[2.5rem] object-cover object-[center_70%]"
            />
            <h2 className="mt-10 text-3xl font-black tracking-tight md:text-4xl">Hand out the first Mission tonight.</h2>
            <Link
              href="/signup"
              className="mt-8 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-amber-300 px-10 py-4 text-lg font-black text-slate-900 shadow-[0_5px_0_#b45309] transition-all duration-200 hover:translate-y-[2px] hover:bg-amber-200 hover:shadow-[0_3px_0_#b45309] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-[4px] active:shadow-none sm:w-auto"
            >
              Start free month
            </Link>
            <p className="mx-auto mt-5 max-w-md text-sm font-medium text-violet-100">{TRIAL_TERMS}</p>
          </div>
        </section>
      </main>

      <footer className="py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-sm md:flex-row">
          <span className="text-lg font-black text-violet-800">Kids Xtra</span>
          <nav aria-label="Footer" className="flex gap-5">
            <Link href="/faq" className={textLink}>FAQ</Link>
            <Link href="/privacy" className={textLink}>Privacy Policy</Link>
            <Link href="/terms" className={textLink}>Terms of Service</Link>
          </nav>
          <p className="font-medium text-slate-600">© {new Date().getFullYear()} Kids Xtra. All rights reserved.</p>
        </div>
        <p className="mt-3 px-4 text-center text-xs text-slate-600">
          Maya and the app screens are examples. Photos from Pexels.
        </p>
      </footer>
    </div>
  )
}
