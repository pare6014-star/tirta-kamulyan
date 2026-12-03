import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { PlaceStats } from '@/components/places/PlaceStats'
import { SpotFilters, type SpotFilter } from '@/components/places/SpotFilters'
import { SpotGrid } from '@/components/places/SpotGrid'
import { TicketFormSheet } from '@/components/places/TicketFormSheet'
import { TicketDetailSheet, type SpotRef } from '@/components/places/TicketDetailSheet'
import { CheckoutSheet } from '@/components/places/CheckoutSheet'
import { TicketHistoryList } from '@/components/places/TicketHistoryList'
import { usePlaces, useSetSpotActive, useTicketHistory } from '@/queries/usePlaces'
import { useSettings } from '@/queries/useSettings'
import { useAuth } from '@/context/AuthProvider'
import { useNow } from '@/hooks/useNow'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { toast } from '@/context/ToastProvider'
import { formatRupiah } from '@/lib/currency'
import { todayISO } from '@/lib/date'
import { messageFromError } from '@/lib/errors'
import { isAdmin } from '@/lib/permissions'
import type { CompleteTicketResult, Ticket } from '@/types'
import type { PlaceView } from '@/services/ticketService'

type PlacesTab = 'map' | 'history'
type SheetMode = 'form' | 'detail' | 'checkout' | null

const TAB_OPTIONS = [
  { value: 'map' as const, label: 'Peta' },
  { value: 'history' as const, label: 'Riwayat' },
]

export function PlacesPage() {
  const placesQuery = usePlaces()
  const settingsQuery = useSettings()
  const spotActiveMutation = useSetSpotActive()
  const { user, role } = useAuth()
  const admin = isAdmin(role)
  const online = useOnlineStatus()
  const now = useNow(30_000)
  const [searchParams, setSearchParams] = useSearchParams()

  const [tab, setTab] = useState<PlacesTab>('map')
  const [filter, setFilter] = useState<SpotFilter>('all')
  const [search, setSearch] = useState('')

  const [sheetMode, setSheetMode] = useState<SheetMode>(null)
  const [formSpotId, setFormSpotId] = useState<string | null>(null)
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null)
  const [detailSpot, setDetailSpot] = useState<SpotRef | null>(null)
  const [checkoutTicket, setCheckoutTicket] = useState<Ticket | null>(null)
  const [checkoutSpotNumber, setCheckoutSpotNumber] = useState(0)

  const today = todayISO()
  const places = placesQuery.data
  const hourlyRate = settingsQuery.data?.hourly_rate ?? user?.settings?.hourly_rate ?? 0

  const historyQuery = useTicketHistory({ limit: 100 })
  const todayQuery = useTicketHistory({ from: today, to: today, limit: 200 })

  const counts = useMemo<Record<SpotFilter, number>>(() => {
    const result: Record<SpotFilter, number> = { all: 0, empty: 0, occupied: 0, inactive: 0 }
    for (const place of places ?? []) {
      result.all += 1
      result[place.status] += 1
    }
    return result
  }, [places])

  const filteredPlaces = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (places ?? []).filter((place) => {
      if (filter !== 'all' && place.status !== filter) return false
      if (!term) return true
      const number = String(place.spot.number)
      const name = place.ticket?.customer_name.toLowerCase() ?? ''
      return number.includes(term) || name.includes(term)
    })
  }, [places, filter, search])

  const emptyPlaces = useMemo(
    () => (places ?? []).filter((place) => place.status === 'empty'),
    [places],
  )

  const refreshPlaces = useCallback(() => {
    void placesQuery.refetch()
    void historyQuery.refetch()
  }, [placesQuery, historyQuery])

  const closeSheet = useCallback(() => {
    setSheetMode(null)
    setFormSpotId(null)
  }, [])

  const handleSelectPlace = useCallback((place: PlaceView) => {
    if (place.status === 'empty') {
      setFormSpotId(place.spot.id)
      setSheetMode('form')
      return
    }
    setDetailTicket(place.ticket ?? null)
    setDetailSpot({ id: place.spot.id, number: place.spot.number })
    setSheetMode('detail')
  }, [])

  const handleSelectHistory = useCallback((ticket: Ticket) => {
    setDetailTicket(ticket)
    setDetailSpot(
      ticket.spot ? { id: ticket.spot.id, number: ticket.spot.number } : null,
    )
    setSheetMode('detail')
  }, [])

  const handleCheckout = useCallback((ticket: Ticket, spot: SpotRef | null) => {
    setCheckoutTicket(ticket)
    setCheckoutSpotNumber(spot?.number ?? ticket.spot?.number ?? 0)
    setSheetMode('checkout')
  }, [])

  const handleCompleted = useCallback((result: CompleteTicketResult) => {
    setSheetMode(null)
    setCheckoutTicket(null)
    toast.success(
      `Tempat ${result.spot_number} selesai. ${formatRupiah(result.total)} tercatat.`,
    )
  }, [])

  const handleCreated = useCallback(() => {
    setSheetMode(null)
    setFormSpotId(null)
  }, [])

  const handleSetSpotActive = useCallback(
    async (spotId: string, active: boolean) => {
      await spotActiveMutation.mutateAsync({ spotId, active })
    },
    [spotActiveMutation],
  )

  const resetFilters = useCallback(() => {
    setFilter('all')
    setSearch('')
  }, [])

  // Deep link dari Beranda: /tempat?action=new&spot=12
  useEffect(() => {
    if (searchParams.get('action') !== 'new') return
    if (!places) return

    const spotParam = Number.parseInt(searchParams.get('spot') ?? '', 10)
    const target = Number.isFinite(spotParam)
      ? places.find((place) => place.spot.number === spotParam && place.status === 'empty')
      : undefined

    setFormSpotId(target?.spot.id ?? null)
    setSheetMode('form')

    const next = new URLSearchParams(searchParams)
    next.delete('action')
    next.delete('spot')
    setSearchParams(next, { replace: true })
  }, [places, searchParams, setSearchParams])

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tempat"
        description="Peta 100 tempat. Ketuk tempat kosong untuk menjual tiket."
        action={
          <Button
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setFormSpotId(null)
              setSheetMode('form')
            }}
          >
            Jual Tiket
          </Button>
        }
      />

      {placesQuery.isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Memuat tempat">
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {[0, 1, 2, 3].map((cell) => (
              <Skeleton key={cell} className="h-[86px] rounded-card" />
            ))}
          </div>
          <Skeleton className="h-12 w-full" />
          <div className="grid grid-cols-5 gap-2 lg:grid-cols-10">
            {Array.from({ length: 20 }, (_, index) => (
              <Skeleton key={index} className="aspect-square w-full" />
            ))}
          </div>
        </div>
      ) : placesQuery.isError ? (
        <ErrorState
          message={messageFromError(placesQuery.error)}
          onRetry={() => void placesQuery.refetch()}
        />
      ) : (
        <>
          <PlaceStats
            empty={counts.empty}
            occupied={counts.occupied}
            inactive={counts.inactive}
            total={places?.length ?? 0}
            ticketsToday={todayQuery.data?.length ?? 0}
          />

          <div role="group" aria-label="Tampilan tempat">
            <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} />
          </div>

          {tab === 'map' ? (
            <div className="space-y-3">
              <SpotFilters
                filter={filter}
                onFilterChange={setFilter}
                search={search}
                onSearchChange={setSearch}
                counts={counts}
                onReset={resetFilters}
              />
              <SpotGrid
                places={filteredPlaces}
                now={now}
                onSelect={handleSelectPlace}
                onReset={resetFilters}
              />
            </div>
          ) : (
            <TicketHistoryList
              tickets={historyQuery.data ?? []}
              loading={historyQuery.isLoading}
              errorMessage={
                historyQuery.isError ? messageFromError(historyQuery.error) : null
              }
              onRetry={() => void historyQuery.refetch()}
              onSelect={handleSelectHistory}
              now={now}
            />
          )}
        </>
      )}

      <TicketFormSheet
        open={sheetMode === 'form'}
        onClose={closeSheet}
        emptyPlaces={emptyPlaces}
        initialSpotId={formSpotId}
        hourlyRate={hourlyRate}
        isAdmin={admin}
        online={online}
        onCreated={handleCreated}
        onRefresh={refreshPlaces}
        onSetSpotActive={handleSetSpotActive}
      />

      <TicketDetailSheet
        open={sheetMode === 'detail'}
        onClose={closeSheet}
        ticket={detailTicket}
        spot={detailSpot}
        now={now}
        isAdmin={admin}
        online={online}
        onCheckout={handleCheckout}
        onRefresh={refreshPlaces}
        onSetSpotActive={handleSetSpotActive}
      />

      <CheckoutSheet
        open={sheetMode === 'checkout'}
        onClose={closeSheet}
        ticket={checkoutTicket}
        spotNumber={checkoutSpotNumber}
        online={online}
        onCompleted={handleCompleted}
        onRefresh={refreshPlaces}
      />
    </div>
  )
}
