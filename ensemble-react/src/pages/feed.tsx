import { EuiFeed } from '@ilecy/ensemble-ui/react'
import type { Components } from '@ilecy/ensemble-ui/components';

type CareerData = {
  Title: string
  start: Date | string
  end: Date | string
}

type FeedData = {
  Title: string
  description: string
  icon?: string
  iconColor?: string
  avatar?: string
  date?: Date | string
  dueDate?: Date | string
  jobType?: string
  careerData?: CareerData[]
}

export default function FeedPage() {
  const data: FeedData[] = [
    {
      Title: 'Oogway',
      description: 'Task created by',
      icon: 'plus',
      iconColor: 'var(--color-success-300)',
    },
    {
      Title: 'frankenstein',
      description: 'State changed to in-progress by',
      icon: 'clock',
      iconColor: 'var(--color-primary-300)',
    },
    {
      Title: 'frankenstein',
      description: 'Merge request sent by',
      icon: 'merge',
      iconColor: 'var(--color-warning-300)',
    },
    {
      Title: 'Optimus prime',
      description: 'Thread started by',
      icon: 'chat-bubble-oval-left',
      iconColor: 'var(--color-primary-300)',
    },
    {
      Title: 'Glickenstein',
      description: 'Merge accepted by',
      icon: 'hand-thumb-up',
      iconColor: 'var(--color-success-300)',
    },
  ]

  const data2: FeedData[] = [
    {
      Title: 'Oogway',
      description:
        "Yesterday is history, tomorrow is a mystery, but today is a gift, that's why it's called the present.",
      icon: 'plus',
      iconColor: 'var(--color-success-300)',
      avatar:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTPieXZrjKPDL6bpor5rsS1JEwDouw_dsxwkQ&s',
      date: new Date('2026-04-10T04:00:00.000Z'),
      dueDate: new Date('2026-05-10T04:00:00.000Z'),
      jobType: 'Fulltime',
      careerData: [
        {
          Title: 'Software developer expert',
          start: new Date('2026-04-10T04:00:00.000Z'),
          end: new Date('2026-04-15T04:00:00.000Z'),
        },
        {
          Title: 'Network and security',
          start: new Date('2026-04-15T04:00:00.000Z'),
          end: new Date('2026-05-10T04:00:00.000Z'),
        },
      ],
    },
    {
      Title: 'frankenstein',
      description:
        'There is something at work in my soul, which I do not understand.',
      icon: 'clock',
      iconColor: 'var(--color-primary-300)',
      avatar:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSuz9uW4lWX3PFQCYcFLVRBwYkWIo0UhKm-VQ&s',
      date: new Date('2026-04-10T04:00:00.000Z'),
      dueDate: new Date('2026-05-10T04:00:00.000Z'),
      jobType: 'Fulltime',
      careerData: [
        {
          Title: 'Software developer expert',
          start: new Date('2026-04-10T04:00:00.000Z'),
          end: new Date('2026-04-15T04:00:00.000Z'),
        },
        {
          Title: 'Network and security',
          start: new Date('2026-04-15T04:00:00.000Z'),
          end: new Date('2026-05-10T04:00:00.000Z'),
        },
      ],
    },
    {
      Title: 'Optimus prime',
      description:
        'Do not lament my absence, for in my spark, I know that this is not the end, but merely a new beginning. Simply put, another transformation.',
      icon: 'chat-bubble-oval-left',
      iconColor: 'var(--color-primary-300)',
      avatar:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7Y4dHZlwU89cTkH6dd42JKz87OJ7AFkgqeg&s',
      date: new Date('2026-04-10T04:00:00.000Z'),
      dueDate: new Date('2026-05-10T04:00:00.000Z'),
      jobType: 'Fulltime',
      careerData: [
        {
          Title: 'Software developer expert',
          start: new Date('2026-04-10T04:00:00.000Z'),
          end: new Date('2026-04-15T04:00:00.000Z'),
        },
        {
          Title: 'Network and security',
          start: new Date('2026-04-15T04:00:00.000Z'),
          end: new Date('2026-05-10T04:00:00.000Z'),
        },
      ],
    },
    {
      Title: 'Glickenstein',
      description: 'Now to take the old cow for a test drive!',
      icon: 'hand-thumb-up',
      iconColor: 'var(--color-success-300)',
      avatar:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRUX0NUi-iOY0nVbn4qof6K3OdXgwKhGPO4CA&s',
      date: new Date('2026-04-10T04:00:00.000Z'),
      dueDate: new Date('2026-05-10T04:00:00.000Z'),
      jobType: 'Fulltime',
      careerData: [
        {
          Title: 'Software developer expert',
          start: new Date('2026-04-10T04:00:00.000Z'),
          end: new Date('2026-04-15T04:00:00.000Z'),
        },
        {
          Title: 'Network and security',
          start: new Date('2026-04-15T04:00:00.000Z'),
          end: new Date('2026-05-10T04:00:00.000Z'),
        },
      ],
    },
  ]

  return (
    <div className="doc">
      <span className="flex">
        <h4 className="title">time line mode:</h4>
        <EuiFeed mode={"timeLine" as Components.EuiFeed["mode"]} data={data} />
      </span>

      <span className="flex">
        <h4 className="title">events mode:</h4>
        <EuiFeed mode={"events" as Components.EuiFeed["mode"]} data={data} />
      </span>

      <span
        className="flex"
        style={{ width: '40vw' }}
      >
        <h4 className="title">Comment mode:</h4>
        <EuiFeed mode={"comment" as Components.EuiFeed["mode"]} data={data2} />
      </span>

      <span className="flex">
        <h4 className="title">Career mode:</h4>
        <EuiFeed mode={"career" as Components.EuiFeed["mode"]} data={data2} />
      </span>
    </div>
  )
}