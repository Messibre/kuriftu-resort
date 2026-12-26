import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { SourceLabel } from '@/components/ui/labels'
import { PageHeader, Section } from '@/components/ui/page'
import { mayOpen } from '@/lib/nav'
import { requireRole } from '@/lib/server/session'

export const metadata: Metadata = { title: 'How to use this' }

const Steps = ({ children }: { children: ReactNode }) => <ol className="ml-5 list-decimal space-y-1.5">{children}</ol>

type Topic = { title: string; page: string; body: ReactNode }
const TOPICS: Topic[] = [
  {
    title: 'See my shifts',
    page: '/my-shifts',
    body: (
      <>
        <p>My shifts shows your own shifts after a manager publishes them. A shift that ends at 06:00 ends the next morning.</p>
        <p>If you see no shifts, your account may not be linked to your name on the staff list. Tell your manager.</p>
      </>
    ),
  },
  {
    title: 'Start the day',
    page: '/today',
    body: <p>Open Today. It shows how full the resort will be tonight, what waits for a decision, who works today and what other people changed. Click a line under “Needs a decision” to go to the right page.</p>,
  },
  {
    title: 'Change the expected number of rooms',
    page: '/forecast',
    body: (
      <>
        <Steps>
          <li>Open Forecast and prices and find the day.</li>
          <li>Type the number of rooms you expect and why.</li>
          <li>Save. Prices and team sizes for that day now use your number.</li>
        </Steps>
        <p>Remove your number to go back to the forecast.</p>
      </>
    ),
  },
  {
    title: 'Approve a price',
    page: '/forecast',
    body: (
      <>
        <Steps>
          <li>Open Forecast and prices.</li>
          <li>Look at the suggested price and the reasons for it.</li>
          <li>Approve it, or type another price and approve that.</li>
        </Steps>
        <p>This keeps the approved price here. It does not change prices in your booking system. You must do that yourself.</p>
      </>
    ),
  },
  {
    title: 'Enter real rooms',
    page: '/revenue',
    body: <p>After each night, open Revenue and type how many rooms were really sold, and the average rate if you know it. The forecast learns from these numbers, so missing days make it worse.</p>,
  },
  {
    title: 'Make the staff schedule',
    page: '/schedule',
    body: (
      <>
        <Steps>
          <li>Open Schedule and choose the week.</li>
          <li>Make a draft. Only managers can see a draft.</li>
          <li>Check the empty places and change shifts by hand. A new draft keeps the shifts you changed.</li>
          <li>Publish. Each person then sees their own shifts.</li>
        </Steps>
        <p>If you change a published shift, the staff member sees the change at once.</p>
      </>
    ),
  },
  {
    title: 'Ask the assistant',
    page: '/assistant',
    body: <p>Ask about rooms, prices, shifts or feedback. The answer says which data it used and how new that data is. It can make mistakes, so check important numbers on the page itself. It cannot change anything.</p>,
  },
  {
    title: 'Give someone access',
    page: '/settings/people',
    body: (
      <>
        <Steps>
          <li>Open People and access and invite the person.</li>
          <li>Copy the link and send it yourself, for example by phone message. It is shown once.</li>
          <li>Send it only to that person. Whoever opens it first can choose the password.</li>
        </Steps>
        <p>When someone leaves, turn off their account on the same page.</p>
      </>
    ),
  },
]

export default async function HelpPage() {
  const me = await requireRole('owner', 'manager', 'staff')
  const topics = TOPICS.filter((topic) => mayOpen(me.role, topic.page === '/today' ? '/' : topic.page))
  return (
    <>
      <PageHeader title="How to use this" />
      <div className="max-w-prose">
        {topics.map((topic) => (
          <Section key={topic.title} title={topic.title}>
            <div className="space-y-3">{topic.body}</div>
          </Section>
        ))}
        {me.role !== 'staff' && (
          <Section title="Where numbers come from">
            <dl className="space-y-3">
              <div>
                <dt><SourceLabel source="actual" /></dt>
                <dd>Someone typed it after the night was over.</dd>
              </div>
              <div>
                <dt><SourceLabel source="forecast" /></dt>
                <dd>The computer worked it out from past nights. The likely range shows how sure it is.</dd>
              </div>
              <div>
                <dt><SourceLabel source="manager" /></dt>
                <dd>A manager typed it, and it is used in place of the forecast.</dd>
              </div>
            </dl>
          </Section>
        )}
        <Section title="When something does not work">
          <ul className="ml-5 list-disc space-y-1.5">
            <li>“The server is waking up”: wait up to a minute. The page opens by itself.</li>
            <li>“You are offline”: you can still read the open page, but you cannot save.</li>
            <li>A change is saved only when the page says so. If you see an error, check the page before you try again.</li>
            <li>On a shared computer, always log out when you are done.</li>
          </ul>
        </Section>
      </div>
    </>
  )
}
