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
import { exportElementToPdf } from '@/lib/pdf-export';
import { getVoucherReferenceNumber, getOperationalBookingByVoucherNo, saveOperationalBooking } from '@/lib/storage';
import { formatDateDMY, formatDayDate } from '@/lib/utils';
import { getRouteSubtitle, getDayMainHeading } from '@/lib/narrative-generator';
import { Itinerary, AppSettings, OperationalBooking } from '@/types';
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
  onBack: () => void;
}

export default function TravelVoucherView({
  itinerary,
  settings,
  onBack
}: TravelVoucherViewProps) {
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const voucherRef = useRef<HTMLDivElement>(null);

  // Voucher reference number with LTV prefix (e.g. LT-2026-0001 -> LTV-2026-0001)
  const voucherReference = getVoucherReferenceNumber(itinerary.referenceNumber);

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
      <div className="flex justify-start sm:justify-center overflow-x-auto p-1 sm:p-4">
        <div 
          ref={voucherRef}
          style={{ width: '794px', minWidth: '794px' }}
          className="bg-slate-100 shadow-2xl transition-transform space-y-6 print:space-y-0 print:shadow-none print:transform-none shrink-0"
        >
          
          {/* ===================================================================== */}
          {/* VOUCHER PAGE 1: Guest Coordinates, Accommodations & Operational Route */}
          {/* ===================================================================== */}
          <div 
            className="pdf-page bg-white text-[#151521] border border-slate-200 relative font-sans flex flex-col justify-between"
            style={{ width: '794px', minWidth: '794px', height: '1123px', minHeight: '1123px', padding: '40px 44px 44px 44px', boxSizing: 'border-box' }}
          >
            <div className="space-y-4">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 border-[#151521] pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg overflow-hidden flex items-center justify-center p-1 bg-slate-50 border border-slate-200">
                    <img 
                      src={settings?.logoUrl || '/logo.png'} 
                      alt={settings?.companyName || "Lobo's Travel Wizard"} 
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <h1 className="text-lg font-black tracking-tight text-[#151521]">
                      {(settings?.companyName || "LOBO'S TRAVEL WIZARD").toUpperCase()}
                    </h1>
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

              {/* Client & Tour Details Box */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                
                {/* Client Coordinates */}
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                    Lead Guest / Booking Holder
                  </span>
                  <div className="text-xs font-bold text-slate-900">
                    {itinerary.clientName}
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span>{itinerary.clientPhone}</span>
                  </div>
                  {itinerary.clientEmail && (
                    <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{itinerary.clientEmail}</span>
                    </div>
                  )}
                </div>

                {/* Tour & Vehicle Coordinates */}
                <div className="space-y-1 border-l border-slate-200 pl-4">
                  <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                    Tour Circuit & Vehicle Assigned
                  </span>
                  <div className="font-bold text-slate-900 text-xs truncate">
                    {itinerary.tourName}
                  </div>
                  <div className="text-slate-600 text-[11px]">
                    <strong>Dates:</strong> {itinerary.datesNotConfirmed ? 'To Be Confirmed' : `${formatDateDMY(itinerary.startDate)} to ${formatDateDMY(itinerary.endDate)} (${itinerary.durationText})`}
                  </div>
                  <div className="text-slate-600 text-[11px]">
                    <strong>Guests:</strong> {paxDisplay.totalPax} Pax · {paxDisplay.summary}
                  </div>
                  <div className="text-slate-900 font-semibold flex items-center gap-1 text-[11px]">
                    <Car className="w-3 h-3 text-amber-600" />
                    <span>{itinerary.vehicleDisplay}</span>
                  </div>
                </div>

              </div>

              {/* Confirmed Travel Tickets & Sector Logistics (if transit booked by us) */}
              {(itinerary.flightBookings?.flightsBookedByUs || itinerary.flightBookings?.railwayBookedByUs || itinerary.flightBookings?.busBookedByUs || itinerary.flightBookings?.outboundBookedByUs) && deduplicatedFlights.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11px] font-bold text-sky-950 uppercase tracking-wider flex items-center gap-1.5">
                    {itinerary.flightBookings?.flightsBookedByUs && <Plane className="w-3.5 h-3.5 text-sky-600" />}
                    {itinerary.flightBookings?.railwayBookedByUs && <Train className="w-3.5 h-3.5 text-emerald-600" />}
                    {itinerary.flightBookings?.busBookedByUs && <Bus className="w-3.5 h-3.5 text-amber-600" />}
                    {getTransitHeaderTitle(itinerary.flightBookings)}
                  </h3>
                  <div className="rounded-lg border border-sky-200 overflow-x-auto shadow-2xs">
                    <table className="w-full text-left text-xs min-w-[600px]">
                      <thead className="bg-[#151521] text-sky-300 font-semibold text-[10px]">
                        <tr>
                          <th className="py-1.5 px-3">Sector</th>
                          <th className="py-1.5 px-3">Carrier / Service</th>
                          <th className="py-1.5 px-3">Route (From ➔ To)</th>
                          <th className="py-1.5 px-3">Timings</th>
                          <th className="py-1.5 px-3">PNR / E-Ticket</th>
                          <th className="py-1.5 px-3">Class / Baggage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-100 text-slate-700 text-[10px] bg-sky-50/20">
                        {deduplicatedFlights.map((fl) => {
                          const mode = fl.transitType || 'flight';
                          const cleanSector = cleanTransitText(fl.sectorTitle);
                          const hasConnectingLegs =
                            mode === 'flight' &&
                            Boolean(fl.isConnecting) &&
                            Array.isArray(fl.connectingLegs) &&
                            fl.connectingLegs.length > 0;
                          const connectingLegs = hasConnectingLegs ? fl.connectingLegs! : [];

                          if (!hasConnectingLegs) {
                            return (
                              <tr key={fl.id} className="hover:bg-sky-50/50">
                                <td className="py-1.5 px-3 font-semibold text-slate-900">
                                  <span className="inline-flex items-center gap-1">
                                    {mode === 'bus' ? <Bus className="w-3 h-3 text-amber-600" /> : mode === 'train' ? <Train className="w-3 h-3 text-emerald-600" /> : <Plane className="w-3 h-3 text-sky-600" />}
                                    <span>{cleanSector || `${fl.departureCity} ➔ ${fl.arrivalCity}`}</span>
                                  </span>
                                </td>
                                <td className="py-1.5 px-3 font-bold text-slate-900">
                                  {fl.airline} {fl.flightNumber}
                                </td>
                                <td className="py-1.5 px-3 font-medium text-slate-800">
                                  {fl.departureCity} ➔ {fl.arrivalCity}
                                </td>
                                <td className="py-1.5 px-3 text-slate-800 font-medium">
                                  {fl.departureTime} – {fl.arrivalTime}
                                </td>
                                <td className="py-1.5 px-3 font-mono font-bold text-sky-900">
                                  {fl.pnr || 'Confirmed'}
                                </td>
                                <td className="py-1.5 px-3 text-slate-500">
                                  {fl.cabinClass ? `${fl.cabinClass} · ` : ''}{fl.baggage || 'Luggage Included'}
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <React.Fragment key={fl.id}>
                              <tr className="hover:bg-sky-50/50 align-top">
                                <td className="py-1.5 px-3 font-semibold text-slate-900">
                                  <div className="inline-flex items-center gap-1">
                                    <Plane className="w-3 h-3 text-sky-600 shrink-0" />
                                    <span>{cleanSector || `${fl.departureCity} ➔ ${fl.arrivalCity}`}</span>
                                  </div>
                                  <div className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                    Connecting · {connectingLegs.length} Stop{connectingLegs.length > 1 ? 's' : ''}
                                  </div>
                                </td>
                                <td className="py-1.5 px-3 text-slate-900 space-y-1">
                                  <div className="font-bold">
                                    <span className="text-[9px] text-sky-700 mr-1">L1:</span>
                                    {fl.airline} {fl.flightNumber}
                                  </div>
                                  {connectingLegs.map((leg, lIdx) => (
                                    <div key={leg.id} className="font-bold">
                                      <span className="text-[9px] text-indigo-700 mr-1">L{lIdx + 2}:</span>
                                      {leg.airline || fl.airline} {leg.flightNumber || ''}
                                    </div>
                                  ))}
                                </td>
                                <td className="py-1.5 px-3 font-medium text-slate-800 space-y-1">
                                  <div>{fl.departureCity} ➔ {connectingLegs[0].layoverCity || 'Layover'}</div>
                                  {connectingLegs.map((leg, lIdx) => {
                                    const isFinal = lIdx === connectingLegs.length - 1;
                                    const nextCity = isFinal ? fl.arrivalCity : connectingLegs[lIdx + 1]?.layoverCity;
                                    return (
                                      <div key={leg.id}>
                                        <span className="text-amber-700 text-[9px] block">
                                          Layover: {leg.layoverCity || 'TBA'}{leg.layoverDuration ? ` (${leg.layoverDuration})` : ''}
                                        </span>
                                        <span>{leg.layoverCity || 'Layover'} ➔ {nextCity || 'Destination'}</span>
                                      </div>
                                    );
                                  })}
                                </td>
                                <td className="py-1.5 px-3 text-slate-800 font-medium space-y-1">
                                  <div>{fl.departureTime || 'TBA'} – {connectingLegs[0].previousArrivalTime || 'TBA'}</div>
                                  {connectingLegs.map((leg, lIdx) => {
                                    const isFinal = lIdx === connectingLegs.length - 1;
                                    const nextArr = isFinal ? fl.arrivalTime : connectingLegs[lIdx + 1]?.previousArrivalTime;
                                    return (
                                      <div key={leg.id} className="pt-2.5">
                                        {leg.departureTime || 'TBA'} – {nextArr || 'TBA'}
                                      </div>
                                    );
                                  })}
                                </td>
                                <td className="py-1.5 px-3 font-mono font-bold text-sky-900 space-y-1">
                                  <div>{fl.pnr || 'Confirmed'}</div>
                                  {connectingLegs.map((leg) => (
                                    <div key={leg.id} className="text-[9.5px] text-slate-600">
                                      {leg.pnr && leg.pnr !== fl.pnr ? leg.pnr : ''}
                                    </div>
                                  ))}
                                </td>
                                <td className="py-1.5 px-3 text-slate-500">
                                  {fl.cabinClass ? `${fl.cabinClass} · ` : ''}{fl.baggage || 'Luggage Included'}
                                </td>
                              </tr>
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Concise Day-wise Operations Summary (Comes First) */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-amber-600" />
                  Day-Wise Sightseeing & Transfer Logistics
                </h3>
                <div className="space-y-1.5">
                  {itinerary.days.map((day) => (
                    <div key={day.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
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

              {/* Confirmed Hotels Matrix (Comes Second, Hidden if Hotels Not Included) */}
              {itinerary.includeHotels !== false && (
                <div className="space-y-1.5">
                  <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    Confirmed Hotel Accommodations
                  </h3>
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#151521] text-amber-300 font-semibold text-[10px]">
                        <tr>
                          <th className="py-1.5 px-3">Day</th>
                          <th className="py-1.5 px-3">Destination</th>
                          <th className="py-1.5 px-3">Hotel Partner</th>
                          <th className="py-1.5 px-3">Room Category</th>
                          <th className="py-1.5 px-3">Meal Plan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700 text-[10px]">
                        {itinerary.days.filter((day) => !day.departureDetails?.enabled && !day.excludeHotel).map((day) => (
                          <tr key={day.id} className="hover:bg-slate-50/50">
                            <td className="py-1.5 px-3 font-semibold text-slate-900">
                              Day {day.dayNumber}
                            </td>
                            <td className="py-1.5 px-3">{day.overnightLocation}</td>
                            <td className="py-1.5 px-3 font-bold text-slate-900">
                              {day.hotel?.name || `Partner Hotel Confirmed (${day.overnightLocation})`}
                            </td>
                            <td className="py-1.5 px-3 text-slate-600">
                              {day.hotel?.roomCategory || 'Deluxe Room'}
                            </td>
                            <td className="py-1.5 px-3 text-slate-600">
                              {day.hotel?.mealPlan || 'Breakfast Included (CP)'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>

            {/* Pinned Page 1 Footer */}
            <div className="proposal-inner-footer pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0 mt-auto print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#151521]">{(settings?.companyName || "Lobo's Travel Wizard")} Operations</span>
                <span>·</span>
                <span>24/7 Helpline: {settings?.phones?.[0] || '+91 9811240072'}</span>
              </div>
              <div className="font-mono">Voucher Ref: {voucherReference}</div>
              <div>Page 1 of 2</div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* VOUCHER PAGE 2: Financial Ledger, Inclusions & Tour Guidelines */}
          {/* ===================================================================== */}
          <div 
            className="pdf-page bg-white text-[#151521] border border-slate-200 relative font-sans flex flex-col justify-between"
            style={{ width: '794px', minWidth: '794px', height: '1123px', minHeight: '1123px', padding: '40px 44px 44px 44px', boxSizing: 'border-box' }}
          >
            <div className="space-y-5">
              
              {/* Top Page 2 Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-xs font-black tracking-tight text-[#151521] uppercase">
                    Service Voucher Commercial Settlement & Terms
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {itinerary.tourName} · Guest: {itinerary.clientName}
                  </p>
                </div>
                <div className="text-right font-mono text-xs font-bold text-[#26214F]">
                  Voucher: {voucherReference}
                </div>
              </div>

              {/* Payment & Financial Ledger Section */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <h3 className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                  Voucher Payment Settlement Ledger
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-400 block text-[10px] mb-0.5">Total Package Value</span>
                    <span className="font-black text-slate-900 text-xs">
                      {itinerary.currencySymbol}{itinerary.totalCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <span className="text-slate-400 block text-[10px] mb-0.5">Advance Received</span>
                    <span className="font-black text-emerald-700 text-xs">
                      {itinerary.currencySymbol}{itinerary.advancePaid.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-amber-200 bg-amber-50/50">
                    <span className="text-amber-800 block text-[10px] mb-0.5 font-semibold">Pending Amount Due</span>
                    <span className="font-black text-amber-950 text-xs">
                      {itinerary.currencySymbol}{itinerary.pendingAmount.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[9px] text-slate-500 block">Status: {itinerary.paymentStatus}</span>
                  </div>
                </div>
              </div>

              {/* Inclusions & Exclusions */}
              <div className="grid grid-cols-2 gap-3 text-xs">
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
                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-300 text-xs text-amber-950 space-y-1 leading-relaxed">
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
              <div className="pt-4 border-t-2 border-[#151521] text-xs text-slate-600 space-y-1.5">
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

            {/* Pinned Page 2 Footer */}
            <div className="proposal-inner-footer pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0 mt-auto print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#151521]">{settings?.companyName || "Lobo's Travel Wizard"}</span>
                <span>·</span>
                <span>{settings?.phones?.[0] || '+91 9811240072'}</span>
              </div>
              <div className="font-mono">Voucher Ref: {voucherReference}</div>
              <div>Page 2 of 2</div>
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
