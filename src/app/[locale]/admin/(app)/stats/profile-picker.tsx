'use client'

import { ChevronDown, FileText } from 'lucide-react'
import { useQueryState } from 'nuqs'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Figma 09 header: switch the profile the stats are about. */
export function ProfilePicker({
  profiles,
  value,
}: {
  profiles: { id: string; title: string }[]
  value: string
}) {
  // shallow URL update: StatsView refetches through SWR
  const [, setProfile] = useQueryState('profile', { scroll: false, history: 'push' })
  const current = profiles.find((p) => p.id === value)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='outline'
          size='lg'
          className='max-w-64'
        >
          <FileText />
          <span className='truncate'>{current?.title}</span>
          <ChevronDown className='opacity-60' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        className='max-h-80 w-72 overflow-y-auto'
      >
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(id) => void setProfile(id)}
        >
          {profiles.map((p) => (
            <DropdownMenuRadioItem
              key={p.id}
              value={p.id}
            >
              <span className='truncate'>{p.title}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
