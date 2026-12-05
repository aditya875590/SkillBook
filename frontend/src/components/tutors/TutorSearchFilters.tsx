import { useState, type FormEvent } from 'react'
import type { Skill } from '../../types'
import { type DiscoveryFilters, TUTOR_SORT_OPTIONS, readDiscoveryFilters } from '../../services/discovery'
import { Icon } from '../ui/Icon'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface Props {
  filters: DiscoveryFilters
  skills: Skill[]
  onChange: (filters: DiscoveryFilters) => void
  onReset: () => void
}

export function TutorSearchFilters({ filters, skills, onChange, onReset }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const key = JSON.stringify(filters)
  const activeCount = [filters.skill, filters.q, filters.minRate, filters.maxRate, filters.minRating].filter(value => value !== undefined).length

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const params = new URLSearchParams()
    for (const [name, value] of form.entries()) params.set(name, String(value))
    onChange(readDiscoveryFilters(params))
    setMobileOpen(false)
  }
  const fields = (mobile: boolean) => <form key={`${key}-${mobile}`} className="discovery-filter-form" onSubmit={submit}>
    <div className="discovery-primary-filters">
      <label>Subject or skill<select name="skill" aria-label="Subject" defaultValue={filters.skill ?? ''} onChange={event => { if (!mobile) event.currentTarget.form?.requestSubmit() }}>
        <option value="">All subjects</option>
        {[...new Set([...(filters.skill ? [filters.skill] : []), ...skills.map(skill => skill.name)])].map(name => <option key={name} value={name}>{name}</option>)}
      </select></label>
      <label>Minimum price · per hour<div className="discovery-price-field"><span>₹</span><input name="minRate" aria-label="Minimum hourly price" type="number" min="0" max="1000000" step="any" placeholder="No minimum" defaultValue={filters.minRate ?? ''} onBlur={event => { if (!mobile && event.currentTarget.value !== String(filters.minRate ?? '')) event.currentTarget.form?.requestSubmit() }} /></div></label>
      <label>Maximum price · per hour<div className="discovery-price-field"><span>₹</span><input name="maxRate" aria-label="Maximum hourly price" type="number" min="0" max="1000000" step="any" placeholder="No maximum" defaultValue={filters.maxRate ?? ''} onBlur={event => { if (!mobile && event.currentTarget.value !== String(filters.maxRate ?? '')) event.currentTarget.form?.requestSubmit() }} /></div></label>
      <label>Tutor rating<select name="minRating" aria-label="Minimum rating" defaultValue={filters.minRating ?? ''} onChange={event => { if (!mobile) event.currentTarget.form?.requestSubmit() }}>
        <option value="">Any rating</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option><option value="4.8">4.8+ stars</option>
        {filters.minRating !== undefined && ![4, 4.5, 4.8].includes(filters.minRating) && <option value={filters.minRating}>{filters.minRating}+ stars</option>}
      </select></label>
    </div>
    <div className="discovery-secondary-filters">
      <div className="discovery-search-field"><Icon name="search" /><input aria-label="Search tutors" name="q" type="search" maxLength={120} placeholder="Search by name or keyword" defaultValue={filters.q ?? ''} /><button type="submit" className="sb-icon-button" aria-label="Search"><Icon name="arrow" /></button></div>
      <label className="discovery-sort">Sort by<select name="sort" aria-label="Sort tutors" defaultValue={filters.sort} onChange={event => { if (!mobile) event.currentTarget.form?.requestSubmit() }}>{TUTOR_SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button className="discovery-clear" type="button" disabled={!activeCount} onClick={() => { onReset(); setMobileOpen(false) }}>Clear filters{activeCount > 0 && ` (${activeCount})`}</button>
    </div>
    {mobile && <Button type="submit" className="discovery-apply">Show results</Button>}
  </form>

  return <>
    <div className="discovery-desktop-filters">{fields(false)}</div>
    <div className="discovery-mobile-toolbar">
      <form key={key} onSubmit={event => {
        event.preventDefault()
        const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
        onChange({ ...filters, q: q || undefined, page: 0 })
      }}><Icon name="search" /><input type="search" name="q" aria-label="Search tutors on mobile" placeholder="Find your tutor" maxLength={120} defaultValue={filters.q ?? ''} /><button type="submit" className="sb-icon-button" aria-label="Search on mobile"><Icon name="arrow" /></button></form>
      <button className="sb-button sb-button-secondary" onClick={() => setMobileOpen(true)}><Icon name="filters" />Filters{activeCount > 0 && <span>{activeCount}</span>}</button>
    </div>
    {mobileOpen && <Modal title="Find your kind of tutor" className="discovery-filter-modal" onClose={() => setMobileOpen(false)}>{fields(true)}</Modal>}
  </>
}
