'use client';

import React, { useRef, useState, useEffect } from 'react';
import { 
  Printer, 
  Download, 
  ChevronLeft, 
  Building2, 
  MapPin, 
  Calendar, 
  Users, 
  Car, 
  CheckCircle2, 
  IndianRupee, 
  ShieldCheck, 
  AlertCircle,
  FileCheck2,
  Phone,
  Mail,
  Plane,
  Train,
  Bus,
  Ship,
  Sailboat,
  TrainTrack,
  PlaneTakeoff,
  Clock
} from 'lucide-react';
import { getVoucherReferenceNumber, getOperationalBookingByVoucherNo } from '@/lib/storage';
import { COMPREHENSIVE_ATTRACTIONS, COMPREHENSIVE_DESTINATIONS, getAttractionImage } from '@/lib/catalog-data';
import { formatDateDMY, formatDayDate, getDayDateISO, resolveFlightDisplayDate } from '@/lib/utils';
import { getDayMainHeading } from '@/lib/narrative-generator';
import { Itinerary, AppSettings, OperationalBooking, Destination, Attraction, ItineraryDay } from '@/types';
import { SafeImage } from '@/components/SafeImage';
import BookingCreationModal from '@/components/BookingCreationModal';
import LoadingIndicator from '@/components/LoadingIndicator';

function cleanTransitText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/flights?\s+booked\s+by\s+us/gi, 'Flight Details')
    .replace(/trains?\s+booked\s+by\s+us/gi, 'Train Details')
    .replace(/railway\s+booked\s+by\s+us/gi, 'Train Details')
    .replace(/bus(?:es)?\s+booked\s+by\s+us/gi, 'Bus Details')
    .replace(/outbound\s+booked\s+by\s+us/gi, 'Transfer / Outbound Details')
    .replace(/\s*\(?booked\s+by\s+us\)?/gi, '')
    .trim();
}

function getTransitHeaderTitle(flightBookings?: Itinerary['flightBookings']): string {
  if (!flightBookings) return 'Flight & Transit Details';
  const hasFlights = flightBookings.flightsBookedByUs || flightBookings.flights?.some(f => !f.transitType || f.transitType === 'flight');
  const hasTrain = flightBookings.railwayBookedByUs || flightBookings.flights?.some(f => f.transitType === 'train');
  const hasBus = flightBookings.busBookedByUs || flightBookings.flights?.some(f => f.transitType === 'bus');

  const modesCount = (hasFlights ? 1 : 0) + (hasTrain ? 1 : 0) + (hasBus ? 1 : 0);
  if (modesCount === 1) {
    if (hasFlights) return 'Flight Details';
    if (hasTrain) return 'Train Details';
    if (hasBus) return 'Bus Details';
  }
  if (flightBookings.outboundBookedByUs && !hasFlights && !hasTrain && !hasBus) {
    return 'Transfer / Outbound Details';
  }
  return 'Flight & Transit Details';
}

interface TravelVoucherViewProps {
  itinerary: Itinerary;
  settings: AppSettings;
  destinations?: Destination[];
  attractions?: Attraction[];
  onBack: () => void;
}

function TravelVoucherView({
  itinerary,
  settings,
  destinations = [],
  attractions = [],
  onBack
}: TravelVoucherViewProps) {
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const voucherRef = useRef<HTMLDivElement>(null);

  // Merge catalog data so cover photo lookup matches ItineraryPreview reliably
  const activeDestinations = React.useMemo(() => {
    const destMap = new Map<string, Destination>();
    COMPREHENSIVE_DESTINATIONS.forEach(d => destMap.set(d.id.toLowerCase(), d));
    destinations.forEach(d => {
      const idKey = d.id.toLowerCase();
      const existing = destMap.get(idKey);
      destMap.set(idKey, existing ? { ...existing, ...d } : d);
    });
    return Array.from(destMap.values());
  }, [destinations]);

  const activeAttractions = React.useMemo(() => {
    const attMap = new Map<string, Attraction>();
    COMPREHENSIVE_ATTRACTIONS.forEach(a => attMap.set(a.id.toLowerCase(), a));
    attractions.forEach(a => {
      const idKey = a.id.toLowerCase();
      const existing = attMap.get(idKey);
      attMap.set(idKey, existing ? { ...existing, ...a } : a);
    });
    return Array.from(attMap.values());
  }, [attractions]);

  // Voucher reference number with LTV prefix (e.g. LT-2026-0001 -> LTV-2026-0001)
  const voucherReference = getVoucherReferenceNumber(itinerary.referenceNumber);

  // Determine whether any accommodations are included or selected on eligible nights
  const hasAccommodations = React.useMemo(() => {
    if (itinerary.includeHotels === false) return false;
    const eligibleDays = (itinerary.days || []).filter(
      day => !day.departureDetails?.enabled && !day.excludeHotel
    );
    if (eligibleDays.length === 0) return false;

    const hasExplicitHotel = eligibleDays.some(day =>
      Boolean(
        day.hotel &&
        (day.hotel.name?.trim() || day.hotel.hotelId?.trim() || day.hotel.roomCategory?.trim() || day.hotel.city?.trim())
      ) ||
      Boolean(
        day.hotelTiers?.threeStar?.name?.trim() || day.hotelTiers?.threeStar?.hotelId?.trim() ||
        day.hotelTiers?.fourStar?.name?.trim() || day.hotelTiers?.fourStar?.hotelId?.trim() ||
        day.hotelTiers?.fiveStar?.name?.trim() || day.hotelTiers?.fiveStar?.hotelId?.trim()
      ) ||
      Boolean(
        day.categoryWiseHotels?.threeStar?.some(h => h?.name?.trim() || h?.hotelId?.trim() || h?.roomCategory?.trim()) ||
        day.categoryWiseHotels?.fourStar?.some(h => h?.name?.trim() || h?.hotelId?.trim() || h?.roomCategory?.trim()) ||
        day.categoryWiseHotels?.fiveStar?.some(h => h?.name?.trim() || h?.hotelId?.trim() || h?.roomCategory?.trim())
      )
    );

    if (hasExplicitHotel) return true;
    if (itinerary.hotelTiersEnabled) return true;
    if (itinerary.lumpSumComponents?.hotel === false) return false;
    if ((itinerary.accommodationRate ?? 0) > 0 || (itinerary.costBreakdown?.accommodation ?? 0) > 0) return true;

    return false;
  }, [
    itinerary.includeHotels,
    itinerary.hotelTiersEnabled,
    itinerary.lumpSumComponents?.hotel,
    itinerary.accommodationRate,
    itinerary.costBreakdown?.accommodation,
    itinerary.days
  ]);

  // Resolve hero/destination cover photo cleanly across explicit coverImage, day sights/images, and starting destination
  const smartCoverImage = React.useMemo(() => {
    if (itinerary.coverImage && itinerary.coverImage.trim()) {
      return itinerary.coverImage.trim();
    }

    const resolveDayFirstPhoto = (day: ItineraryDay): string | null => {
      const candidates = [
        ...(day.attractionIds || []),
        ...(day.attractionNames || []),
        ...(day.isMultiCity && day.cities
          ? day.cities.flatMap(c => [...(c.attractionIds || []), ...(c.attractionNames || [])])
          : [])
      ];

      for (const raw of candidates) {
        const q = String(raw || '').toLowerCase().trim();
        if (!q) continue;
        const att =
          activeAttractions.find(a => a.id.toLowerCase() === q || a.name.toLowerCase() === q) ||
          activeAttractions.find(
            a =>
              a.name.toLowerCase().startsWith(q) ||
              q.startsWith(a.name.toLowerCase()) ||
              a.name.toLowerCase().includes(q) ||
              q.includes(a.name.toLowerCase())
          );
        const img =
          att?.image ||
          getAttractionImage(att?.id || q) ||
          getAttractionImage(att?.name || q) ||
          getAttractionImage(raw);
        if (img) return img;
      }

      if (Array.isArray(day.images) && day.images[0]) {
        return day.images[0];
      }
      return null;
    };

    for (const day of itinerary.days || []) {
      const found = resolveDayFirstPhoto(day);
      if (found) return found;
    }

    const firstDestName =
      itinerary.days?.[0]?.destination ||
      (itinerary.days?.[0]?.isMultiCity && itinerary.days[0]?.cities?.[0]?.destination) ||
      'Delhi';

    const matchedDest = activeDestinations.find(
      d => d.name.toLowerCase() === firstDestName.toLowerCase() || d.id.toLowerCase() === firstDestName.toLowerCase()
    );
    if (matchedDest?.heroImage) {
      return matchedDest.heroImage;
    }

    return 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80';
  }, [itinerary.coverImage, itinerary.days, activeAttractions, activeDestinations]);

  // Deduplicate flight sectors and connecting legs
  const deduplicatedFlights = React.useMemo(() => {
    const rawFlights = itinerary.flightBookings?.flights || [];
    const seenFlightIds = new Set<string>();
    const seenFlightSigs = new Set<string>();
    const result: typeof rawFlights = [];

    for (const fl of rawFlights) {
      if (!fl) continue;
      if (fl.id && seenFlightIds.has(fl.id)) continue;

      const hasFlightIdentity = Boolean(fl.flightNumber?.trim() || fl.departureCity?.trim() || fl.arrivalCity?.trim());
      const flightSig = `${fl.type}|${fl.transitType || 'flight'}|${(fl.airline || '').trim().toLowerCase()}|${(fl.flightNumber || '').trim().toLowerCase()}|${(fl.departureCity || '').trim().toLowerCase()}|${(fl.arrivalCity || '').trim().toLowerCase()}|${(fl.departureTime || '').trim().toLowerCase()}`;
      if (hasFlightIdentity && seenFlightSigs.has(flightSig)) continue;

      if (fl.id) seenFlightIds.add(fl.id);
      if (hasFlightIdentity) seenFlightSigs.add(flightSig);

      if ((fl.transitType || 'flight') === 'flight' && fl.isConnecting && Array.isArray(fl.connectingLegs) && fl.connectingLegs.length > 0) {
        const seenLegIds = new Set<string>();
        const seenLegSigs = new Set<string>();
        const leg1Sig = `${(fl.airline || '').trim().toLowerCase()}|${(fl.flightNumber || '').trim().toLowerCase()}|${(fl.departureCity || '').trim().toLowerCase()}|${(fl.departureTime || '').trim().toLowerCase()}`;
        if (fl.flightNumber?.trim() || fl.departureTime?.trim()) {
          seenLegSigs.add(leg1Sig);
        }

        const uniqueLegs = fl.connectingLegs.filter((leg) => {
          if (!leg) return false;
          if (leg.id && seenLegIds.has(leg.id)) return false;

          const hasLegIdentity = Boolean(leg.flightNumber?.trim() || leg.layoverCity?.trim() || leg.departureTime?.trim());
          const legSig = `${(leg.airline || fl.airline || '').trim().toLowerCase()}|${(leg.flightNumber || '').trim().toLowerCase()}|${(leg.layoverCity || '').trim().toLowerCase()}|${(leg.departureTime || '').trim().toLowerCase()}`;
          if (hasLegIdentity && seenLegSigs.has(legSig)) return false;

          if (leg.id) seenLegIds.add(leg.id);
          if (hasLegIdentity) seenLegSigs.add(legSig);
          return true;
        });

        result.push({
          ...fl,
          connectingLegs: uniqueLegs,
          isConnecting: uniqueLegs.length > 0
        });
      } else {
        result.push(fl);
      }
    }

    return result;
  }, [itinerary.flightBookings?.flights]);

  const paxDisplay = React.useMemo(() => {
    const adults = typeof itinerary.adults === 'number' && itinerary.adults > 0 ? itinerary.adults : 1;
    const children = typeof itinerary.children === 'number' && itinerary.children >= 0
      ? itinerary.children
      : (Array.isArray(itinerary.childrenDetails) ? itinerary.childrenDetails.length : 0);
    const computedTotal = adults + children;
    const totalPax = typeof itinerary.totalPax === 'number' && itinerary.totalPax >= computedTotal
      ? itinerary.totalPax
      : computedTotal;

    let computedBreakdown = `${adults} ${adults === 1 ? 'Adult' : 'Adults'}`;
    if (children > 0) {
      const details = Array.isArray(itinerary.childrenDetails) ? itinerary.childrenDetails.slice(0, children) : [];
      const ageLabels = details
        .filter((c) => c !== null && c !== undefined && typeof c.age === 'number')
        .map((c) => (c.age > 0 ? `Age ${c.age}` : 'Infant'));
      const agesText = ageLabels.length > 0 ? ` (${ageLabels.join(', ')})` : '';
      computedBreakdown += ` + ${children} ${children === 1 ? 'Child' : 'Children'}${agesText}`;
    }

    const summary =
      itinerary.paxSummary && itinerary.paxSummary.trim() && (children === 0 || /child/i.test(itinerary.paxSummary))
        ? itinerary.paxSummary.trim()
        : computedBreakdown;

    return { totalPax, summary };
  }, [itinerary.adults, itinerary.children, itinerary.childrenDetails, itinerary.totalPax, itinerary.paxSummary]);

  const routeSubtitle = React.useMemo(() => {
    const cities: string[] = [];
    (itinerary.days || []).forEach(d => {
      if (d.isMultiCity && d.cities) {
        d.cities.forEach(c => {
          if (c.destination && !cities.includes(c.destination)) cities.push(c.destination);
        });
      } else {
        if (d.destination && !cities.includes(d.destination)) cities.push(d.destination);
      }
      if (d.overnightLocation && !cities.includes(d.overnightLocation)) cities.push(d.overnightLocation);
    });
    return cities.join(' • ');
  }, [itinerary.days]);

  // Show booking creation modal once if no booking exists for this voucher yet
  useEffect(() => {
    const existing = getOperationalBookingByVoucherNo(voucherReference);
    if (!existing) {
      setShowBookingModal(true);
    }
  }, [voucherReference]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportPdf = async () => {
    if (!voucherRef.current) return;
    setIsExporting(true);

    try {
      const sanitizedTour = (itinerary.tourName || 'Tour').replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
      const filename = `${voucherReference}_${sanitizedTour}_Travel-Voucher.pdf`;
      const { exportElementToPdf } = await import('@/lib/pdf-export');
      await exportElementToPdf(voucherRef.current, filename);
    } catch (e) {
      console.error('Voucher PDF generation error', e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Centered Exporting Loading Overlay */}
      {isExporting && (
        <LoadingIndicator
          fullScreen
          size="lg"
          variant="dark"
          message="Generating Travel Voucher PDF"
          subtext="Compiling guest voucher, transit vouchers & hotel vouchers. Please wait..."
        />
      )}
      
      {/* Top Floating Controls */}
      <div className="no-print sticky top-16 z-30 bg-[#151521]/95 backdrop-blur-md text-white p-3.5 sm:p-4 rounded-2xl shadow-xl border border-[#26214F] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Return to Tour</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-amber-300">
                {voucherReference}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                CONFIRMED TRAVEL VOUCHER
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate max-w-[200px]">
              Guest: {itinerary.clientName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print A4</span>
          </button>

          <button
            onClick={handleExportPdf}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition active:scale-95 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-950" />
            <span>{isExporting ? 'Generating Voucher...' : 'Download Voucher PDF'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Swipe Hint */}
      <div className="sm:hidden px-4 text-center">
        <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200 rounded-lg py-1.5 px-3">
          💡 Swipe horizontally to preview A4 pages, or tap <strong>Download Voucher PDF</strong> above.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* FIXED A4 VOUCHER CONTAINER (794px × 1123px - Standard A4 96 DPI) */}
      {/* ========================================================================= */}
      <div className="flex justify-center w-full max-w-full overflow-x-hidden p-1 sm:p-4">
        <div 
          ref={voucherRef}
          style={{ width: '100%', maxWidth: '794px' }}
          className="bg-slate-100 shadow-2xl transition-transform space-y-6 print:space-y-0 print:shadow-none print:transform-none min-w-0"
        >
          
          {/* ===================================================================== */}
          {/* VOUCHER PAGE 1: Hero Photo, Client Summary, Packs & Flights Together */}
          {/* ===================================================================== */}
          <div 
            className="proposal-section pdf-page cover-page bg-white text-[#151521] border border-slate-200 relative font-sans flex flex-col justify-between px-5 py-6 sm:px-[44px] sm:py-[34px] overflow-x-hidden"
            style={{ width: '100%', maxWidth: '794px', minHeight: '1123px', boxSizing: 'border-box' }}
          >
            {(() => {
              const hasTransitSection = Boolean(
                (itinerary.flightBookings?.flightsBookedByUs ||
                  itinerary.flightBookings?.railwayBookedByUs ||
                  itinerary.flightBookings?.busBookedByUs ||
                  itinerary.flightBookings?.outboundBookedByUs) &&
                deduplicatedFlights.length > 0
              );

              return (
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-center justify-between border-b-2 border-[#151521] pb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-lg overflow-hidden flex items-center justify-center p-1 bg-slate-50 border border-slate-200">
                        <img 
                          src={settings?.logoUrl || '/logo.png'} 
                          alt={settings?.companyName || "Lobo's Travel Wizard"} 
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div>
                        <h2 className="text-lg font-black tracking-tight text-[#151521]">
                          {(settings?.companyName || "LOBO'S TRAVEL WIZARD").toUpperCase()}
                        </h2>
                        <p className="text-[10px] text-[#9899A1] font-medium">
                          {settings?.tagline || ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="inline-block px-2.5 py-0.5 rounded bg-[#151521] text-amber-300 font-extrabold text-[10px] tracking-widest uppercase mb-1">
                        CONFIRMED SERVICE VOUCHER
                      </div>
                      <div className="font-mono text-sm font-black text-[#26214F]">
                        Voucher Ref: {voucherReference}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Tour Ref: {itinerary.referenceNumber} · Issued: {itinerary.confirmedAt ? new Date(itinerary.confirmedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : new Date().toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  </div>

                  {/* Tour Titles */}
                  <div className="space-y-0.5">
                    <h1 className="text-2xl font-black text-[#151521] tracking-tight leading-tight">
                      {itinerary.tourName.toUpperCase()}
                    </h1>
                    {routeSubtitle && (
                      <p className="text-xs font-semibold tracking-wider text-[#26214F] uppercase">
                        {routeSubtitle}
                      </p>
                    )}
                  </div>

                  {/* Grouped Client Summary, Packs/Guests & Flights Block */}
                  <div className="space-y-2.5 break-inside-avoid">
                    {/* Client & Tour Details Box */}
                    <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      {/* Client Coordinates */}
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                          Lead Guest / Booking Holder
                        </span>
                        <div className="text-xs font-bold text-slate-900">
                          {itinerary.clientName}
                        </div>
                        {itinerary.clientPhone && (
                          <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                            <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{itinerary.clientPhone}</span>
                          </div>
                        )}
                        {itinerary.clientEmail && (
                          <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{itinerary.clientEmail}</span>
                          </div>
                        )}
                      </div>

                      {/* Tour & Vehicle Coordinates */}
                      <div className="space-y-1 border-l border-slate-200 pl-4">
                        <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                          Tour Schedule & Vehicle Assigned
                        </span>
                        <div className="text-slate-700 text-[11px]">
                          <strong>Dates:</strong>{' '}
                          {itinerary.datesNotConfirmed
                            ? 'To Be Confirmed'
                            : `${formatDateDMY(itinerary.startDate)} to ${formatDateDMY(itinerary.endDate)}`}
                        </div>
                        <div className="text-slate-700 text-[11px]">
                          <strong>Duration:</strong> {itinerary.durationText}
                        </div>
                        <div className="text-slate-900 font-semibold flex items-center gap-1 text-[11px]">
                          <Car className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>
                            {itinerary.vehicleDisplay?.trim() ||
                              (itinerary.vehicleBrand === 'Vehicle Not Selected Yet'
                                ? 'Vehicle Not Selected Yet'
                                : `${itinerary.vehicleBrand} ${itinerary.vehicleModel}`)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Packs / Total Guests Summary Bar */}
                    <div className="flex flex-wrap items-center justify-between p-2.5 px-3.5 rounded-xl bg-[#151521] text-white text-xs gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Users className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-bold text-amber-300">
                          Total Guests: {paxDisplay.totalPax} Pax
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-white">
                          {paxDisplay.summary}
                        </span>
                      </div>
                      {itinerary.hotelTiersEnabled && hasAccommodations && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                          Confirmed Tier:{' '}
                          {itinerary.selectedHotelTier === '3_star'
                            ? '3★ Comfort'
                            : itinerary.selectedHotelTier === '5_star'
                            ? '5★ Luxury'
                            : '4★ Deluxe'}
                        </span>
                      )}
                    </div>

                    {/* Confirmed Travel Tickets & Sector Logistics (Flight Cards grouped on Page 1) */}
                    {hasTransitSection && (
                      <div className="p-3 rounded-xl bg-gradient-to-br from-sky-50 to-indigo-50/60 border border-sky-200 text-xs space-y-2">
                        <div className="flex items-center justify-between border-b border-sky-200/80 pb-1.5">
                          <span className="font-bold text-sky-950 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                            {itinerary.flightBookings?.flightsBookedByUs && <Plane className="w-3.5 h-3.5 text-sky-600" />}
                            {itinerary.flightBookings?.railwayBookedByUs && <Train className="w-3.5 h-3.5 text-emerald-600" />}
                            {itinerary.flightBookings?.busBookedByUs && <Bus className="w-3.5 h-3.5 text-amber-600" />}
                            {getTransitHeaderTitle(itinerary.flightBookings)}
                          </span>
                          <span className="text-[10px] font-bold text-sky-800 bg-sky-200/60 px-2 py-0.5 rounded">
                            Confirmed Tickets & Schedule
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          {deduplicatedFlights.map((fl) => {
                            const mode = fl.transitType || 'flight';
                            const cleanSector = cleanTransitText(fl.sectorTitle);
                            const hasConnectingLegs =
                              mode === 'flight' &&
                              Boolean(fl.isConnecting) &&
                              Array.isArray(fl.connectingLegs) &&
                              fl.connectingLegs.length > 0;
                            const connectingLegs = hasConnectingLegs ? fl.connectingLegs! : [];
                            const tripStartIso = !itinerary.datesNotConfirmed && itinerary.startDate ? itinerary.startDate : undefined;
                            const tripEndIso = !itinerary.datesNotConfirmed
                              ? (itinerary.endDate || (itinerary.startDate ? getDayDateISO(itinerary.startDate, itinerary.days?.length || itinerary.daysCount || 1) : undefined))
                              : undefined;
                            const sectorFallbackDate = fl.type === 'arrival' ? tripStartIso : fl.type === 'departure' ? tripEndIso : undefined;
                            const primaryDepDate = resolveFlightDisplayDate(fl.departureDate, fl.arrivalDate, sectorFallbackDate);
                            const primaryArrDate = resolveFlightDisplayDate(fl.arrivalDate, fl.departureDate, sectorFallbackDate);

                            return (
                              <div
                                key={fl.id}
                                className={`bg-white/95 p-2 rounded-lg border border-sky-100 shadow-2xs space-y-1.5 break-inside-avoid ${
                                  hasConnectingLegs ? 'sm:col-span-2' : ''
                                }`}
                              >
                                {/* Top Header Row: Direction Badge, Airline + Flight Number (direct), and PNR */}
                                <div className="space-y-1 border-b border-sky-100/80 pb-1">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1 ${
                                        fl.type === 'arrival'
                                          ? 'bg-indigo-100 text-indigo-800'
                                          : fl.type === 'departure'
                                          ? 'bg-sky-100 text-sky-800'
                                          : 'bg-purple-100 text-purple-800'
                                      }`}>
                                        {mode === 'bus' ? <Bus className="w-2.5 h-2.5" /> : mode === 'train' ? <Train className="w-2.5 h-2.5" /> : <Plane className="w-2.5 h-2.5" />}
                                        <span>
                                          {cleanSector || (fl.type === 'arrival'
                                            ? (mode === 'bus' ? 'Inbound Bus' : mode === 'train' ? 'Inbound Train' : 'Inbound Flight')
                                            : fl.type === 'departure'
                                            ? (mode === 'bus' ? 'Outbound Bus' : mode === 'train' ? 'Outbound Train' : 'Outbound Flight')
                                            : (mode === 'bus' ? 'Inter-City Bus' : mode === 'train' ? 'Train Sector' : 'Domestic Sector'))}
                                        </span>
                                      </span>
                                      {hasConnectingLegs && (
                                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200/70">
                                          Connecting · {connectingLegs.length} Stop{connectingLegs.length > 1 ? 's' : ''}
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-mono text-[10px] font-bold text-slate-700">
                                      {mode === 'bus' ? 'Ticket: ' : 'PNR: '}{fl.pnr || 'Confirmed'}
                                    </span>
                                  </div>

                                  {!hasConnectingLegs && (
                                    <div className="flex items-center gap-1.5 text-[10.5px] text-slate-700">
                                      <strong className="text-slate-900">{fl.airline}</strong>
                                      {fl.flightNumber && (
                                        <span className="font-mono font-bold text-sky-900">{fl.flightNumber}</span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {!hasConnectingLegs ? (
                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-0.5">
                                    {/* Departure Column: City on top, Time and Date directly underneath */}
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 text-[11px] leading-tight break-words">
                                        {fl.departureCity || 'Origin'}
                                      </div>
                                      <div className="text-[10px] font-semibold text-slate-600 mt-0.5">
                                        {fl.departureTime || 'TBA'}
                                      </div>
                                      {primaryDepDate && (
                                        <div className="text-[9.5px] font-medium text-slate-500 mt-0.5">
                                          {primaryDepDate}
                                        </div>
                                      )}
                                    </div>

                                    {/* Centered Right Arrow */}
                                    <span className="text-sky-600 font-bold text-xs px-1 text-center">➔</span>

                                    {/* Arrival Column: Destination City on top, Time and Date directly underneath */}
                                    <div className="min-w-0 text-right">
                                      <div className="font-bold text-slate-900 text-[11px] leading-tight break-words">
                                        {fl.arrivalCity || 'Destination'}
                                      </div>
                                      <div className="text-[10px] font-semibold text-slate-600 mt-0.5">
                                        {fl.arrivalTime || 'TBA'}
                                      </div>
                                      {primaryArrDate && (
                                        <div className="text-[9.5px] font-medium text-slate-500 mt-0.5">
                                          {primaryArrDate}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    {/* Leg 1 Card */}
                                    {(() => {
                                      const leg1ArrDate = resolveFlightDisplayDate(
                                        connectingLegs[0].previousArrivalDate,
                                        fl.departureDate,
                                        fl.arrivalDate,
                                        sectorFallbackDate
                                      );
                                      return (
                                        <div className="bg-slate-50/90 px-2 py-1 rounded border border-slate-100 space-y-1">
                                          <div className="flex items-center justify-between text-[10px] text-slate-700 border-b border-slate-200/60 pb-0.5">
                                            <span>
                                              <span className="font-bold text-sky-800 mr-1">Leg 1:</span>
                                              <strong className="text-slate-900">{fl.airline}</strong>{' '}
                                              <span className="font-mono font-semibold text-sky-900">{fl.flightNumber}</span>
                                            </span>
                                            {fl.pnr && (
                                              <span className="font-mono text-[9px] text-slate-500">PNR: {fl.pnr}</span>
                                            )}
                                          </div>
                                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                            <div className="min-w-0">
                                              <div className="font-bold text-slate-900 text-[10.5px] leading-tight break-words">
                                                {fl.departureCity || 'Origin'}
                                              </div>
                                              <div className="text-[9.5px] font-semibold text-slate-600 mt-0.5">
                                                {fl.departureTime || 'TBA'}
                                              </div>
                                              {primaryDepDate && (
                                                <div className="text-[9px] font-medium text-slate-500 mt-0.5">
                                                  {primaryDepDate}
                                                </div>
                                              )}
                                            </div>
                                            <span className="text-sky-600 font-bold text-xs px-1 text-center">➔</span>
                                            <div className="min-w-0 text-right">
                                              <div className="font-bold text-slate-900 text-[10.5px] leading-tight break-words">
                                                {connectingLegs[0].layoverCity || 'Layover'}
                                              </div>
                                              <div className="text-[9.5px] font-semibold text-slate-600 mt-0.5">
                                                {connectingLegs[0].previousArrivalTime || 'TBA'}
                                              </div>
                                              {leg1ArrDate && (
                                                <div className="text-[9px] font-medium text-slate-500 mt-0.5">
                                                  {leg1ArrDate}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })()}

                                    {connectingLegs.map((leg, legIdx) => {
                                      const isFinal = legIdx === connectingLegs.length - 1;
                                      const nextLeg = !isFinal ? connectingLegs[legIdx + 1] : null;
                                      const nextCity = isFinal ? fl.arrivalCity : nextLeg?.layoverCity;
                                      const nextArrivalTime = isFinal ? fl.arrivalTime : nextLeg?.previousArrivalTime;
                                      const legDepDate = resolveFlightDisplayDate(
                                        leg.departureDate,
                                        leg.previousArrivalDate,
                                        fl.departureDate,
                                        fl.arrivalDate,
                                        sectorFallbackDate
                                      );
                                      const legArrDate = isFinal
                                        ? resolveFlightDisplayDate(fl.arrivalDate, leg.departureDate, fl.departureDate, sectorFallbackDate)
                                        : resolveFlightDisplayDate(nextLeg?.previousArrivalDate, leg.departureDate, fl.arrivalDate, sectorFallbackDate);
                                      return (
                                        <React.Fragment key={leg.id}>
                                          <div className="flex items-center gap-1.5 text-[9.5px] font-semibold text-amber-800 bg-amber-50/90 px-2 py-0.5 rounded border border-amber-200/60">
                                            <Clock className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                                            <span>
                                              Layover in {leg.layoverCity || 'Connection Airport'}
                                              {leg.layoverDuration ? ` (${leg.layoverDuration})` : ''}
                                            </span>
                                          </div>

                                          <div className="bg-sky-50/70 px-2 py-1 rounded border border-sky-100 space-y-1">
                                            <div className="flex items-center justify-between text-[10px] text-slate-700 border-b border-sky-200/60 pb-0.5">
                                              <span>
                                                <span className="font-bold text-indigo-800 mr-1">Leg {legIdx + 2}:</span>
                                                <strong className="text-slate-900">{leg.airline || fl.airline}</strong>{' '}
                                                <span className="font-mono font-semibold text-indigo-900">{leg.flightNumber || ''}</span>
                                              </span>
                                              {leg.pnr && leg.pnr !== fl.pnr && (
                                                <span className="font-mono text-[9px] text-slate-500">PNR: {leg.pnr}</span>
                                              )}
                                            </div>
                                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                                              <div className="min-w-0">
                                                <div className="font-bold text-slate-900 text-[10.5px] leading-tight break-words">
                                                  {leg.layoverCity || 'Layover'}
                                                </div>
                                                <div className="text-[9.5px] font-semibold text-slate-600 mt-0.5">
                                                  {leg.departureTime || 'TBA'}
                                                </div>
                                                {legDepDate && (
                                                  <div className="text-[9px] font-medium text-slate-500 mt-0.5">
                                                    {legDepDate}
                                                  </div>
                                                )}
                                              </div>
                                              <span className="text-sky-600 font-bold text-xs px-1 text-center">➔</span>
                                              <div className="min-w-0 text-right">
                                                <div className="font-bold text-slate-900 text-[10.5px] leading-tight break-words">
                                                  {nextCity || 'Destination'}
                                                </div>
                                                <div className="text-[9.5px] font-semibold text-slate-600 mt-0.5">
                                                  {nextArrivalTime || 'TBA'}
                                                </div>
                                                {legArrDate && (
                                                  <div className="text-[9px] font-medium text-slate-500 mt-0.5">
                                                    {legArrDate}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </React.Fragment>
                                      );
                                    })}
                                  </div>
                                )}

                                {(fl.cabinClass || fl.baggage) && (
                                  <div className="text-[9.5px] text-slate-500 border-t border-slate-100 pt-1 flex items-center justify-between">
                                    <span>{fl.cabinClass ? `Class: ${fl.cabinClass}` : 'Confirmed Booking'}</span>
                                    <span>{fl.baggage || 'Standard Baggage'}</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Pinned Page 1 Footer */}
            <div className="proposal-inner-footer pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0 mt-auto print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#151521]">{(settings?.companyName || "Lobo's Travel Wizard")} Operations</span>
                <span>·</span>
                <span>24/7 Helpline: {settings?.phones?.[0] || '+91 9811240072'}</span>
              </div>
              <div className="font-mono">Voucher Ref: {voucherReference}</div>
              <div>Guest & Transit Overview</div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* VOUCHER PAGE 2+: Operations Schedule, Hotels, Settlement & Terms      */}
          {/* ===================================================================== */}
          <div 
            className="proposal-section daily-schedule-page bg-white text-[#151521] border border-slate-200 relative font-sans flex flex-col justify-between px-5 py-7 sm:px-[44px] sm:py-[44px] overflow-x-hidden"
            style={{ width: '100%', maxWidth: '794px', minHeight: '1123px', boxSizing: 'border-box' }}
          >
            <div className="space-y-5">
              
              {/* Top Section Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-xs font-black tracking-tight text-[#151521] uppercase">
                    Service Voucher Operational Schedule, Hotels & Settlement
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {itinerary.tourName} · Guest: {itinerary.clientName}
                  </p>
                </div>
                <div className="text-right font-mono text-xs font-bold text-[#26214F]">
                  Voucher: {voucherReference}
                </div>
              </div>

              {/* Concise Day-wise Operations Summary */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-amber-600" />
                  Day-Wise Sightseeing & Transfer Logistics
                </h3>
                <div className="space-y-1.5">
                  {itinerary.days.map((day) => (
                    <div key={day.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] break-inside-avoid">
                      <div className="flex items-center justify-between font-bold text-slate-900 mb-0.5 gap-2">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-[#151521] text-amber-300 text-[10px] font-bold">
                            Day {day.dayNumber}
                          </span>
                          {!itinerary.datesNotConfirmed && itinerary.startDate && (
                            <span className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded font-semibold whitespace-nowrap">
                              {formatDayDate(itinerary.startDate, day.dayNumber)}
                            </span>
                          )}
                          <span>— {getDayMainHeading(day)}</span>
                          <span className="text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded">
                            Destination: {day.isMultiCity && day.cities && day.cities.length > 0 ? day.cities.map(c => c.destination).join(' ➔ ') : (day.destination || day.overnightLocation)}
                          </span>
                        </span>
                        {day.departureDetails?.enabled ? (
                          <span className="text-[10px] text-sky-700 font-semibold bg-sky-100/70 px-1.5 py-0.5 rounded">
                            Departure Day
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-normal">
                            Overnight: {day.overnightLocation}
                          </span>
                        )}
                      </div>

                      {/* Day 1 Arrival Info */}
                      {day.dayNumber === 1 && day.arrivalDetails?.enabled && (() => {
                        const arr = day.arrivalDetails;
                        const isTrain = arr.transitType === 'train' || arr.point === 'Railway Station';
                        const isBus = arr.transitType === 'bus' || arr.point === 'Bus Terminal';
                        const isTransfer = arr.point === 'Hotel Pickup' || arr.point === 'City Center' || arr.point === 'Other';
                        const rawNum = arr.flightOrTrainNumber?.trim() || '';
                        const cleanNum = rawNum.replace(/^(flight|train|bus)\s*/i, '').trim();
                        const numLabel = cleanNum ? (isTrain ? `Train ${cleanNum}` : isBus ? `Bus ${cleanNum}` : `Flight ${cleanNum}`) : rawNum;

                        return (
                          <div className="text-indigo-900 text-[10px] font-medium bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 inline-block mb-1 mr-2">
                            {isTransfer ? 'Pick-up' : 'Arrival'}: {arr.pickupLocation || arr.point} {!isTransfer && numLabel && `(${numLabel})`} {arr.arrivalTime && `at ${arr.arrivalTime}`} {!day.excludeHotel && itinerary.includeHotels !== false ? `· ${arr.checkInTiming === 'after_sightseeing' ? 'Check-in After Tour' : 'Hotel Check-in First'}` : ''}
                          </div>
                        );
                      })()}

                      {/* Final Day Departure Info */}
                      {day.departureDetails?.enabled && (() => {
                        const dep = day.departureDetails;
                        const isTrain = dep.transitType === 'train' || dep.point === 'Railway Station';
                        const isBus = dep.transitType === 'bus' || dep.point === 'Bus Terminal';
                        const isTransfer = dep.point === 'Hotel Drop' || dep.point === 'City Center' || dep.point === 'Other';
                        const rawNum = dep.flightOrTrainNumber?.trim() || '';
                        const cleanNum = rawNum.replace(/^(flight|train|bus)\s*/i, '').trim();
                        const numLabel = cleanNum ? (isTrain ? `Train ${cleanNum}` : isBus ? `Bus ${cleanNum}` : `Flight ${cleanNum}`) : rawNum;

                        return (
                          <div className="text-sky-900 text-[10px] font-medium bg-sky-50 px-2 py-0.5 rounded border border-sky-100 inline-block mb-1">
                            {isTransfer ? 'Drop-off' : 'Departure'}: {dep.dropLocation || dep.point} {!isTransfer && numLabel && `(${numLabel})`} {dep.departureTime && `at ${dep.departureTime}`}
                          </div>
                        );
                      })()}

                      {/* Sights */}
                      {(() => {
                        const sights: string[] = [];
                        if (day.attractionNames && day.attractionNames.length > 0) {
                          day.attractionNames.forEach(n => {
                            if (!sights.includes(n)) sights.push(n);
                          });
                        }
                        if (day.isMultiCity && day.cities) {
                          day.cities.forEach(c => {
                            if (c.attractionNames) {
                              c.attractionNames.forEach(n => {
                                if (!sights.includes(n)) sights.push(n);
                              });
                            }
                          });
                        }
                        if (sights.length === 0) return null;
                        return (
                          <div className="text-slate-600 text-[10px] mb-0.5">
                            <strong>Sightseeing Spots:</strong> {sights.join(', ')}
                          </div>
                        );
                      })()}

                      {/* Multi-city or inter-city transits (Car, Flight, Train, Bus, Cruise, Ferry, Toy Train, Seaplane) */}
                      {day.isMultiCity && day.cities && day.cities.length > 1 && (
                        <div className="text-[10px] font-medium flex flex-wrap gap-2 text-slate-700">
                          {day.cities.map((c, cIdx) => {
                            if (cIdx >= day.cities!.length - 1) return null;
                            const nextC = day.cities![cIdx + 1]?.destination;
                            if (c.transitType === 'flight') {
                              return (
                                <span key={c.id || cIdx} className="text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 flex items-center gap-1 font-semibold">
                                  <Plane className="w-3 h-3 text-indigo-600" />
                                  <span>Flight: {c.destination} → {nextC} ({c.flightToNext?.airline || ''} {c.flightToNext?.flightNumber || ''} · {c.flightToNext?.departureTime || ''} - {c.flightToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'train') {
                              return (
                                <span key={c.id || cIdx} className="text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1 font-semibold">
                                  <Train className="w-3 h-3 text-emerald-600" />
                                  <span>Train: {c.destination} → {nextC} ({c.trainToNext?.trainName || ''} {c.trainToNext?.trainNumber || ''} · {c.trainToNext?.departureTime || ''} - {c.trainToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'bus') {
                              return (
                                <span key={c.id || cIdx} className="text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-1 font-semibold">
                                  <Bus className="w-3 h-3 text-amber-600" />
                                  <span>Bus: {c.destination} → {nextC} ({c.busToNext?.operator || ''} {c.busToNext?.busNumber || ''} · {c.busToNext?.departureTime || ''} - {c.busToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'cruise') {
                              return (
                                <span key={c.id || cIdx} className="text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200 flex items-center gap-1 font-semibold">
                                  <Ship className="w-3 h-3 text-teal-600" />
                                  <span>Cruise: {c.destination} → {nextC} ({c.cruiseToNext?.cruiseLine || ''} {c.cruiseToNext?.vesselName || ''} · {c.cruiseToNext?.departureTime || ''} - {c.cruiseToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'ferry') {
                              return (
                                <span key={c.id || cIdx} className="text-cyan-800 bg-cyan-50 px-1.5 py-0.5 rounded border border-cyan-200 flex items-center gap-1 font-semibold">
                                  <Sailboat className="w-3 h-3 text-cyan-600" />
                                  <span>Ferry: {c.destination} → {nextC} ({c.ferryToNext?.operator || ''} {c.ferryToNext?.vesselName || ''} · {c.ferryToNext?.departureTime || ''} - {c.ferryToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'toy_train') {
                              return (
                                <span key={c.id || cIdx} className="text-orange-800 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-200 flex items-center gap-1 font-semibold">
                                  <TrainTrack className="w-3 h-3 text-orange-600" />
                                  <span>Toy Train: {c.destination} → {nextC} ({c.toyTrainToNext?.trainName || ''} {c.toyTrainToNext?.trainNumber || ''} · {c.toyTrainToNext?.departureTime || ''} - {c.toyTrainToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else if (c.transitType === 'seaplane') {
                              return (
                                <span key={c.id || cIdx} className="text-sky-800 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200 flex items-center gap-1 font-semibold">
                                  <PlaneTakeoff className="w-3 h-3 text-sky-600" />
                                  <span>Seaplane: {c.destination} → {nextC} ({c.seaplaneToNext?.operator || ''} {c.seaplaneToNext?.flightNumber || ''} · {c.seaplaneToNext?.departureTime || ''} - {c.seaplaneToNext?.arrivalTime || ''})</span>
                                </span>
                              );
                            } else {
                              return (
                                <span key={c.id || cIdx} className="text-amber-800 flex items-center gap-1">
                                  <Car className="w-3 h-3 text-amber-600" />
                                  <span>Drive: {c.destination} → {nextC}{c.driveToNext?.routeVia ? ` via ${c.driveToNext.routeVia}` : ''}</span>
                                </span>
                              );
                            }
                          })}
                        </div>
                      )}
                      {!day.isMultiCity && day.transfer && (
                        <div className="text-amber-800 text-[10px] font-medium flex items-center gap-1">
                          <Car className="w-3 h-3 text-amber-600" />
                          <span>Transfer: {day.transfer.from} → {day.transfer.to}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Confirmed Hotels Matrix (Hidden when Hotels Excluded or Not Included) */}
              {hasAccommodations && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                      Confirmed Hotel Accommodations
                    </h3>
                    {itinerary.hotelTiersEnabled && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                        {itinerary.selectedHotelTier === '3_star'
                          ? '3-Star (Comfort)'
                          : itinerary.selectedHotelTier === '5_star'
                          ? '5-Star (Luxury)'
                          : '4-Star (Deluxe)'}
                      </span>
                    )}
                  </div>
                  <div className="rounded-lg border border-slate-200 w-full overflow-x-hidden print:overflow-visible">
                    <table className="w-full text-left text-xs hotel-accommodations-table">
                      <thead className="bg-[#151521] text-amber-300 font-semibold text-[10px]">
                        <tr>
                          <th className="py-1.5 px-3">Day / Night</th>
                          <th className="py-1.5 px-3">Destination</th>
                          <th className="py-1.5 px-3">Hotel Partner</th>
                          <th className="py-1.5 px-3">Room Category</th>
                          <th className="py-1.5 px-3">Meal Plan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300 text-slate-800 text-[10px]">
                        {itinerary.days.filter((day) => !day.departureDetails?.enabled && !day.excludeHotel).map((day, rowIdx) => {
                          const isOddRow = rowIdx % 2 === 0;
                          const rowBg = isOddRow ? '#E5EAF2' : '#FFFFFF';
                          const activeTierKey =
                            itinerary.selectedHotelTier === '3_star'
                              ? 'threeStar'
                              : itinerary.selectedHotelTier === '5_star'
                              ? 'fiveStar'
                              : 'fourStar';
                          const activeOptIdx = itinerary.pricingTiers?.[activeTierKey]?.activeOptionIndex ?? 0;
                          const tierOption = itinerary.hotelTiersEnabled
                            ? (itinerary.hotelConfigMode === 'category_wise'
                                ? (day.categoryWiseHotels?.[activeTierKey]?.[activeOptIdx] || day.categoryWiseHotels?.[activeTierKey]?.[0] || day.hotelTiers?.[activeTierKey])
                                : (day.hotelTiers?.[activeTierKey] || day.categoryWiseHotels?.[activeTierKey]?.[0]))
                            : undefined;
                          const displayedHotel = (tierOption?.name?.trim() ? tierOption : null) || day.hotel || tierOption;

                          return (
                            <tr
                              key={day.id}
                              className="break-inside-avoid border-b border-slate-300"
                              style={{
                                backgroundColor: rowBg,
                                WebkitPrintColorAdjust: 'exact',
                                printColorAdjust: 'exact',
                              }}
                            >
                              <td className="py-1.5 px-3 font-semibold text-slate-900 whitespace-nowrap bg-transparent">
                                <div>Day {day.dayNumber}</div>
                                {!itinerary.datesNotConfirmed && itinerary.startDate && (
                                  <div className="text-[9.5px] text-slate-500 font-normal">
                                    {formatDayDate(itinerary.startDate, day.dayNumber)}
                                  </div>
                                )}
                              </td>
                              <td className="py-1.5 px-3 bg-transparent">{day.overnightLocation}</td>
                              <td className="py-1.5 px-3 font-bold text-slate-900 bg-transparent">
                                {displayedHotel?.name || `Partner Hotel Confirmed (${day.overnightLocation})`}
                              </td>
                              <td className="py-1.5 px-3 text-slate-600 bg-transparent">
                                {displayedHotel?.roomCategory || 'Deluxe Room'}
                              </td>
                              <td className="py-1.5 px-3 text-slate-700 bg-transparent">
                                {displayedHotel?.mealPlan || 'Breakfast Included (CP)'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Payment & Financial Ledger Section */}
              {(() => {
                const currSym = itinerary.currencySymbol || '₹';
                const enabledTiers = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
                const isCategoryWise = itinerary.hotelConfigMode === 'category_wise';

                const tierMeta: Array<{
                  tierKey: 'threeStar' | 'fourStar' | 'fiveStar';
                  starTier: '3_star' | '4_star' | '5_star';
                  label: string;
                  enabled: boolean;
                  fallbackCost: number;
                  activeWrapClass: string;
                  titleTextClass: string;
                  activeBadgeClass: string;
                }> = [
                  {
                    tierKey: 'threeStar',
                    starTier: '3_star',
                    label: '3★ Comfort',
                    enabled: enabledTiers.star3 !== false,
                    fallbackCost: Math.round(itinerary.totalCost * 0.85),
                    activeWrapClass: 'bg-amber-50/80 border-amber-400 ring-1 ring-amber-400/50',
                    titleTextClass: 'text-amber-900',
                    activeBadgeClass: 'bg-amber-500 text-slate-950',
                  },
                  {
                    tierKey: 'fourStar',
                    starTier: '4_star',
                    label: '4★ Deluxe',
                    enabled: enabledTiers.star4 !== false,
                    fallbackCost: itinerary.totalCost,
                    activeWrapClass: 'bg-blue-50/80 border-blue-400 ring-1 ring-blue-400/50',
                    titleTextClass: 'text-blue-900',
                    activeBadgeClass: 'bg-blue-600 text-white',
                  },
                  {
                    tierKey: 'fiveStar',
                    starTier: '5_star',
                    label: '5★ Luxury',
                    enabled: enabledTiers.star5 !== false,
                    fallbackCost: Math.round(itinerary.totalCost * 1.3),
                    activeWrapClass: 'bg-purple-50/80 border-purple-400 ring-1 ring-purple-400/50',
                    titleTextClass: 'text-purple-900',
                    activeBadgeClass: 'bg-purple-600 text-white',
                  },
                ];

                const getTierSlotInfo = (tierKey: 'threeStar' | 'fourStar' | 'fiveStar') => {
                  const savedLabels = itinerary.pricingTiers?.[tierKey]?.optionLabels || [];
                  const maxDayLen = itinerary.days.reduce((max, d) => {
                    if (d.departureDetails?.enabled || d.excludeHotel) return max;
                    return Math.max(max, d.categoryWiseHotels?.[tierKey]?.length || 0);
                  }, 0);
                  const count = Math.max(1, savedLabels.length, maxDayLen);
                  const labels = Array.from({ length: count }, (_, i) => savedLabels[i]?.trim() || `Option ${i + 1}`);
                  return { count, labels };
                };

                const enabledTierMeta = tierMeta.filter(t => t.enabled);
                const hasMultiCategoryOptions = Boolean(
                  itinerary.hotelTiersEnabled &&
                  isCategoryWise &&
                  enabledTierMeta.some(t => getTierSlotInfo(t.tierKey).count > 1)
                );

                const optionCards = hasMultiCategoryOptions
                  ? enabledTierMeta.flatMap(t => {
                      const tierPricing = itinerary.pricingTiers?.[t.tierKey];
                      const tCost = tierPricing?.totalCost || t.fallbackCost;
                      const slotInfo = getTierSlotInfo(t.tierKey);
                      const activeOptIdx = tierPricing?.activeOptionIndex ?? 0;
                      const isTierSelected = itinerary.selectedHotelTier === t.starTier;

                      return slotInfo.labels.map((optLbl, optIdx) => {
                        const optPrice = tierPricing?.optionPrices?.[`opt-${optIdx}`] ?? (optIdx === 0 ? tCost : 0);
                        const advanceVal = Number(itinerary.advancePaid || 0);
                        const balanceVal = Math.max(0, optPrice - advanceVal);
                        const isOptSelected = isTierSelected && activeOptIdx === optIdx;

                        return {
                          key: `${t.tierKey}-opt-${optIdx}`,
                          tier: t,
                          optIdx,
                          optLbl,
                          optPrice,
                          advanceVal,
                          balanceVal,
                          isOptSelected,
                        };
                      });
                    })
                  : [];

                const optionGridClass = optionCards.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2';

                return (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                        Voucher Payment Settlement Ledger
                      </h3>
                      <span className="text-[10px] text-slate-500 font-semibold">
                        Status: {itinerary.paymentStatus}
                      </span>
                    </div>

                    {hasMultiCategoryOptions ? (
                      <div className={`grid ${optionGridClass} gap-2.5`}>
                        {optionCards.map(item => (
                          <div
                            key={item.key}
                            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                            className={`break-inside-avoid min-w-0 w-full box-border p-3 rounded-xl border space-y-2 ${
                              item.isOptSelected ? item.tier.activeWrapClass : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className={`font-black text-[11px] leading-snug break-words ${item.tier.titleTextClass}`}>
                                {item.tier.label} — OPT {item.optIdx + 1}: {item.optLbl}
                              </span>
                              {item.isOptSelected && (
                                <span className={`shrink-0 text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wide ${item.tier.activeBadgeClass}`}>
                                  Selected
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/95 border border-slate-200">
                                <span className="text-slate-500 font-medium text-[10px]">Total Tour Package</span>
                                <span className="font-black text-slate-950 whitespace-nowrap">
                                  {currSym}{item.optPrice.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/95 border border-slate-200">
                                <span className="text-slate-500 font-medium text-[10px]">Advance Deposit</span>
                                <span className="font-bold text-emerald-700 whitespace-nowrap">
                                  {currSym}{item.advanceVal.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50/70 border border-amber-200">
                                <span className="text-amber-800 font-semibold text-[10px]">Balance Due</span>
                                <span className="font-black text-amber-950 whitespace-nowrap">
                                  {currSym}{item.balanceVal.toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-3 break-inside-avoid">
                        <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                          <span className="text-slate-400 block text-[10px] mb-0.5">Total Package Value</span>
                          <span className="font-black text-slate-900 text-xs">
                            {currSym}{itinerary.totalCost.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                          <span className="text-slate-400 block text-[10px] mb-0.5">Advance Received</span>
                          <span className="font-black text-emerald-700 text-xs">
                            {currSym}{itinerary.advancePaid.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2.5 bg-white rounded-lg border border-amber-200 bg-amber-50/50">
                          <span className="text-amber-800 block text-[10px] mb-0.5 font-semibold">Pending Amount Due</span>
                          <span className="font-black text-amber-950 text-xs">
                            {currSym}{itinerary.pendingAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[9px] text-slate-500 block">Status: {itinerary.paymentStatus}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Inclusions & Exclusions */}
              <div className="grid grid-cols-2 gap-3 text-xs break-inside-avoid">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="font-bold text-slate-900 block text-[11px] mb-1 uppercase tracking-wider">
                    Services Included Under Voucher
                  </span>
                  <ul className="space-y-1 text-slate-600 text-[10px]">
                    {(() => {
                      const list = Array.isArray(itinerary.inclusions)
                        ? itinerary.inclusions
                        : (typeof itinerary.inclusions === 'string' ? (itinerary.inclusions as string).split('\n') : []);
                      const filtered = list.map(s => String(s || '').trim()).filter(Boolean);
                      return filtered.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>{item}</span>
                        </li>
                      ));
                    })()}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="font-bold text-slate-900 block text-[11px] mb-1 uppercase tracking-wider">
                    Services Excluded
                  </span>
                  <ul className="space-y-1 text-slate-600 text-[10px]">
                    {(() => {
                      const list = Array.isArray(itinerary.exclusions)
                        ? itinerary.exclusions
                        : (typeof itinerary.exclusions === 'string' ? (itinerary.exclusions as string).split('\n') : []);
                      const filtered = list.map(s => String(s || '').trim()).filter(Boolean);
                      return filtered.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-rose-500 font-bold">✕</span>
                          <span>{item}</span>
                        </li>
                      ));
                    })()}
                  </ul>
                </div>
              </div>

              {/* Important Operating Instructions */}
              {(() => {
                const cleanedTerms = (settings?.voucherTerms || '')
                  .replace(/Please reconfirm all hotel,?\s*sightseeing and transfer arrangements before the start of the tour\.?/gi, '')
                  .replace(/Chauffeur duty hours:?\s*08:00\s*AM to 08:00\s*PM for [^.]*\.?/gi, '')
                  .replace(/\s{2,}/g, ' ')
                  .trim();

                if (!cleanedTerms) return null;

                return (
                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-300 text-xs text-amber-950 space-y-1 leading-relaxed break-inside-avoid">
                    <span className="font-bold block text-[11px] uppercase tracking-wider">
                      Important Tour Instructions:
                    </span>
                    <p className="text-[10px] text-slate-700">
                      {cleanedTerms}
                    </p>
                  </div>
                );
              })()}

              {/* Footer & Contacts */}
              <div className="pt-4 border-t-2 border-[#151521] text-xs text-slate-600 space-y-1.5 break-inside-avoid">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-900 text-xs">{(settings?.companyName || "Lobo's Travel Wizard")} Operations Desk</div>
                  <div className="font-mono text-[11px] font-bold text-[#26214F]">Voucher: {voucherReference}</div>
                </div>
                <div className="text-[10px] text-slate-500">
                  Chauffeur Helplines: {(settings?.phones || []).join(' | ')} · Email: {settings?.email || ''} · {settings?.website || ''}
                </div>
                <div className="text-[9px] text-slate-400">
                  {settings?.address || ''}
                </div>
              </div>

            </div>

            {/* Pinned Section Footer */}
            <div className="proposal-inner-footer pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0 mt-auto print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#151521]">{settings?.companyName || "Lobo's Travel Wizard"}</span>
                <span>·</span>
                <span>{settings?.phones?.[0] || '+91 9811240072'}</span>
              </div>
              <div className="font-mono">Voucher Ref: {voucherReference}</div>
              <div>Schedule, Hotels & Settlement</div>
            </div>
          </div>

          {/* Global Repeating Fixed Print Footer across all printed pages */}
          <div className="print-fixed-footer hidden print:flex">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#151521]">{(settings?.companyName || "Lobo's Travel Wizard")} Operations</span>
              <span>·</span>
              <span>24/7 Helpline: {settings?.phones?.[0] || '+91 9811240072'}</span>
            </div>
            <div className="font-mono font-semibold">Voucher Ref: {voucherReference}</div>
            <div>Confirmed Service Voucher</div>
          </div>

        </div>
      </div>

      {showBookingModal && (
        <BookingCreationModal
          itinerary={itinerary}
          voucherNo={voucherReference}
          settings={settings}
          onComplete={(_booking: OperationalBooking) => setShowBookingModal(false)}
          onDismiss={() => setShowBookingModal(false)}
        />
      )}
    </div>
  );
}

export default React.memo(TravelVoucherView);
