'use client';

import React, { useState, useRef, useEffect } from 'react';
import { 
  Download, 
  Printer, 
  Edit3, 
  Save, 
  Copy, 
  Ticket, 
  CheckCircle2, 
  Check,
  MapPin, 
  Calendar, 
  Users, 
  Car, 
  Phone, 
  Mail, 
  Globe, 
  Clock, 
  Building2, 
  ShieldCheck, 
  AlertCircle, 
  ZoomIn, 
  ZoomOut, 
  Sparkles,
  ChevronLeft,
  Plane,
  Train,
  Bus,
  Compass,
  ArrowRight,
  IndianRupee,
  Camera,
  Star,
  Layers,
  Ship,
  Sailboat,
  TrainTrack,
  PlaneTakeoff
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { getVoucherReferenceNumber } from '@/lib/storage';
import { COMPREHENSIVE_ATTRACTIONS, COMPREHENSIVE_DESTINATIONS, getAttractionImage } from '@/lib/catalog-data';
import { formatDateDMY, formatDayDate, getDayDateISO, resolveFlightDisplayDate } from '@/lib/utils';
import { ensureOvernightStayText, getRouteSubtitle, getDayMainHeading } from '@/lib/narrative-generator';
import { Itinerary, AppSettings, ItineraryDay, DayMealPlan, Destination, Attraction, HotelStarTier, DayHotelTiers, TierPricingData, PricingTiers, DayHotelSelection } from '@/types';
import { SafeImage } from './SafeImage';
import LoadingIndicator from './LoadingIndicator';

interface ItineraryPreviewProps {
  itinerary: Itinerary;
  settings: AppSettings;
  destinations?: Destination[];
  attractions?: Attraction[];
  onEdit: () => void;
  onSave: (updated: Itinerary) => void;
  onDuplicate: (id: string) => void;
  onConfirmBooking: (id: string) => void;
  onGenerateVoucher: (id: string) => void;
  onBack: () => void;
}

function ItineraryPreview({
  itinerary: initialItinerary,
  settings,
  destinations = [],
  attractions = [],
  onEdit,
  onSave,
  onDuplicate,
  onConfirmBooking,
  onGenerateVoucher,
  onBack
}: ItineraryPreviewProps) {
  const [itinerary, setItinerary] = useState<Itinerary>(initialItinerary);

  useEffect(() => {
    setItinerary(initialItinerary);
  }, [initialItinerary]);
  const [isInlineEditMode, setIsInlineEditMode] = useState<boolean>(false);
  const [editingDayTitleId, setEditingDayTitleId] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<boolean>(false);
  const [hotelMatrixView, setHotelMatrixView] = useState<'matrix' | '3_star' | '4_star' | '5_star'>('matrix');

  // Helper to determine if any accommodations are included or selected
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

  // Deduplicate flight sectors and connecting flight legs so Leg 1 / Leg 2 never repeat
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

  // Reliable guest/pack count & breakdown formatter (adults + children with ages + total count)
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

    return { totalPax, adults, children, summary };
  }, [itinerary.adults, itinerary.children, itinerary.childrenDetails, itinerary.totalPax, itinerary.paxSummary]);

  const handleUpdateDayTitle = (dayIndex: number, newTitle: string) => {
    const updatedDays = [...itinerary.days];
    updatedDays[dayIndex] = {
      ...updatedDays[dayIndex],
      title: newTitle,
    };
    const updatedItinerary = {
      ...itinerary,
      days: updatedDays,
    };
    setItinerary(updatedItinerary);
    return updatedItinerary;
  };

  const handleSwitchTier = (tier: HotelStarTier) => {
    const tierKey = tier === '3_star' ? 'threeStar' : tier === '5_star' ? 'fiveStar' : 'fourStar';
    const tierPricing = itinerary.pricingTiers?.[tierKey];
    const activeOptIdx = tierPricing?.activeOptionIndex ?? 0;
    const optionTotal = itinerary.hotelConfigMode === 'category_wise'
      ? tierPricing?.optionPrices?.[`opt-${activeOptIdx}`]
      : undefined;
    const newTotal = optionTotal ?? tierPricing?.totalCost ?? itinerary.totalCost;
    const newTransport = tierPricing?.transportCost ?? itinerary.transportRate;
    const newAccommodation = tierPricing?.accommodationCost ?? Math.max(0, newTotal - (newTransport || 0));
    const newPending = Math.max(0, newTotal - itinerary.advancePaid);
    const newPaymentStatus = itinerary.advancePaid >= newTotal ? 'Paid' : (itinerary.advancePaid > 0 ? 'Partially Paid' : 'Unpaid');

    const updatedDays = itinerary.days.map(d => {
      const optHotel = itinerary.hotelConfigMode === 'category_wise'
        ? (d.categoryWiseHotels?.[tierKey]?.[activeOptIdx] || d.categoryWiseHotels?.[tierKey]?.[0] || d.hotelTiers?.[tierKey])
        : d.hotelTiers?.[tierKey];
      if (optHotel) {
        return { ...d, hotel: optHotel };
      }
      return d;
    });

    setItinerary(prev => ({
      ...prev,
      selectedHotelTier: tier,
      totalCost: newTotal,
      transportRate: newTransport,
      accommodationRate: newAccommodation,
      pendingAmount: newPending,
      paymentStatus: newPaymentStatus,
      days: updatedDays
    }));
  };

  const getPreviewTierSlots = (tierKey: 'threeStar' | 'fourStar' | 'fiveStar') => {
    const savedLabels = itinerary.pricingTiers?.[tierKey]?.optionLabels || [];
    const maxDayLen = itinerary.days.reduce((max, d) => {
      if (d.departureDetails?.enabled || d.excludeHotel) return max;
      return Math.max(max, d.categoryWiseHotels?.[tierKey]?.length || 0);
    }, 0);
    const count = Math.max(1, savedLabels.length, maxDayLen);
    const labels = Array.from({ length: count }, (_, i) => savedLabels[i]?.trim() || `Option ${i + 1}`);
    return { count, labels };
  };

  const handleSwitchCategoryOption = (tier: HotelStarTier, optIdx: number, fallbackPrice: number) => {
    const tierKey = tier === '3_star' ? 'threeStar' : tier === '5_star' ? 'fiveStar' : 'fourStar';
    setItinerary(prev => {
      const currentTiers = prev.pricingTiers || {};
      const existingTier = currentTiers[tierKey] || { totalCost: prev.totalCost };
      const newTotal = existingTier.optionPrices?.[`opt-${optIdx}`] ?? fallbackPrice ?? existingTier.totalCost ?? prev.totalCost;
      const newTransport = existingTier.transportCost ?? prev.transportRate;
      const newAccommodation = Math.max(0, newTotal - (newTransport || 0) - (prev.flightRate || 0));
      const newPending = Math.max(0, newTotal - prev.advancePaid);
      const newPaymentStatus = prev.advancePaid >= newTotal ? 'Paid' : (prev.advancePaid > 0 ? 'Partially Paid' : 'Unpaid');

      const updatedDays = prev.days.map(d => {
        const optHotel = d.categoryWiseHotels?.[tierKey]?.[optIdx] || d.categoryWiseHotels?.[tierKey]?.[0] || d.hotelTiers?.[tierKey];
        if (!optHotel) return d;
        return { ...d, hotel: optHotel };
      });

      return {
        ...prev,
        selectedHotelTier: tier,
        totalCost: newTotal,
        transportRate: newTransport,
        accommodationRate: newAccommodation,
        pendingAmount: newPending,
        paymentStatus: newPaymentStatus,
        days: updatedDays,
        pricingTiers: {
          ...currentTiers,
          [tierKey]: {
            ...existingTier,
            activeOptionIndex: optIdx,
            activeOptionKey: `opt-${optIdx}`,
            totalCost: newTotal,
            accommodationCost: newAccommodation,
          },
        },
      };
    });
  };

  const previewContainerRef = useRef<HTMLDivElement>(null);

  // Dynamic lookup catalogues (merges custom items with comprehensive catalogues to prevent shadowing)
  const activeAttractions = React.useMemo(() => {
    const custom = Array.isArray(attractions) ? attractions : [];
    const merged = [...custom];
    COMPREHENSIVE_ATTRACTIONS.forEach(a => {
      if (!merged.some(m => m.id === a.id || m.name.toLowerCase() === a.name.toLowerCase())) {
        merged.push(a);
      }
    });
    return merged;
  }, [attractions]);

  const activeDestinations = React.useMemo(() => {
    const custom = Array.isArray(destinations) ? destinations : [];
    const merged = [...custom];
    COMPREHENSIVE_DESTINATIONS.forEach(d => {
      if (!merged.some(m => m.id === d.id || m.name.toLowerCase() === d.name.toLowerCase())) {
        merged.push(d);
      }
    });
    return merged;
  }, [destinations]);

  // Derived route subtitle
  const routeSubtitle = React.useMemo(() => {
    const cities: string[] = [];
    itinerary.days.forEach(d => {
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

  // Derived unique tour destinations covered across all days
  const tourDestinations = React.useMemo(() => {
    const list: string[] = [];
    itinerary.days.forEach(d => {
      if (d.isMultiCity && d.cities) {
        d.cities.forEach(c => {
          if (c.destination && !list.includes(c.destination)) list.push(c.destination);
        });
      } else if (d.destination && !list.includes(d.destination)) {
        list.push(d.destination);
      }
      if (d.overnightLocation && !list.includes(d.overnightLocation)) {
        list.push(d.overnightLocation);
      }
    });
    return list;
  }, [itinerary.days]);

  // Helper to remove any internal agency or "booked by us" wording from client-facing text
  const cleanTransitText = (text?: string): string => {
    if (!text) return '';
    return text
      .replace(/flights?\s+booked\s+by\s+us/gi, 'Flight Details')
      .replace(/trains?\s+booked\s+by\s+us/gi, 'Train Details')
      .replace(/railway\s+booked\s+by\s+us/gi, 'Train Details')
      .replace(/bus(?:es)?\s+booked\s+by\s+us/gi, 'Bus Details')
      .replace(/outbound\s+booked\s+by\s+us/gi, 'Transfer / Outbound Details')
      .replace(/\s*\(?booked\s+by\s+us\)?/gi, '')
      .trim();
  };

  // Helper to get clean client-facing transit section header
  const getTransitHeaderTitle = (flightBookings?: Itinerary['flightBookings']): string => {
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
  };

  // Helper to format day destination(s)
  const getDayDestinationsText = (day: ItineraryDay): string => {
    if (day.isMultiCity && day.cities && day.cities.length > 0) {
      const cityNames = day.cities.map(c => c.destination).filter(Boolean);
      if (cityNames.length > 0) return cityNames.join(' ➔ ');
    }
    return day.destination || day.overnightLocation || 'Destination';
  };

  // Helper to collect all sights/attractions for a day
  const getDayAttractionNames = (day: ItineraryDay): string[] => {
    const sights: string[] = [];
    if (day.attractionNames && day.attractionNames.length > 0) {
      day.attractionNames.forEach(n => {
        if (!sights.includes(n)) sights.push(n);
      });
    }
    if (day.isMultiCity && day.cities && day.cities.length > 0) {
      day.cities.forEach(c => {
        if (c.attractionNames && c.attractionNames.length > 0) {
          c.attractionNames.forEach(n => {
            if (!sights.includes(n)) sights.push(n);
          });
        }
      });
    }
    if (sights.length === 0 && day.attractionIds && day.attractionIds.length > 0) {
      day.attractionIds.forEach(id => {
        const found = COMPREHENSIVE_ATTRACTIONS.find(a => a.id === id);
        if (found && !sights.includes(found.name)) sights.push(found.name);
      });
    }
    return sights;
  };

  // Helper to retrieve all destination details (with descriptions) for a day
  const getDayDestinationDetails = (day: ItineraryDay): { id?: string; name: string; state?: string; description?: string }[] => {
    const destList: { id?: string; name: string; state?: string; description?: string }[] = [];
    const seenNames = new Set<string>();

    const addDest = (name?: string, explicitDesc?: string) => {
      if (!name || !name.trim()) return;
      const trimmed = name.trim();
      const lower = trimmed.toLowerCase();
      if (seenNames.has(lower)) return;
      seenNames.add(lower);

      const found = activeDestinations.find(d => d.name.toLowerCase() === lower || d.id.toLowerCase() === lower)
        || COMPREHENSIVE_DESTINATIONS.find(d => d.name.toLowerCase() === lower || d.id.toLowerCase() === lower);

      const desc = explicitDesc?.trim() 
        || (found as any)?.shortDescription?.trim() 
        || (found as any)?.detailedDescription?.trim() 
        || (found as any)?.description?.trim() 
        || '';

      destList.push({
        id: found?.id || trimmed,
        name: found?.name || trimmed,
        state: found?.state,
        description: desc
      });
    };

    if (day.isMultiCity && day.cities && day.cities.length > 0) {
      day.cities.forEach(c => {
        addDest(c.destination, c.destinationDescription);
      });
    } else {
      addDest(day.destination, day.destinationDescription);
    }

    return destList;
  };

  // Helper to retrieve detailed sightseeing spots (with descriptions, unesco, category, duration) for a day
  const getDaySightseeingDetails = (day: ItineraryDay): {
    id: string;
    name: string;
    category?: string;
    duration?: string;
    unesco?: boolean;
    description?: string;
  }[] => {
    const list: {
      id: string;
      name: string;
      category?: string;
      duration?: string;
      unesco?: boolean;
      description?: string;
    }[] = [];
    const seenNames = new Set<string>();

    const processItem = (idOrName: string, explicitDesc?: string) => {
      if (!idOrName || !idOrName.trim()) return;
      const trimmed = idOrName.trim();
      const lower = trimmed.toLowerCase();

      // Find in activeAttractions or COMPREHENSIVE_ATTRACTIONS
      const found = activeAttractions.find(a => a.id.toLowerCase() === lower || a.name.toLowerCase() === lower)
        || COMPREHENSIVE_ATTRACTIONS.find(a => a.id.toLowerCase() === lower || a.name.toLowerCase() === lower);

      const name = found?.name || trimmed;
      if (seenNames.has(name.toLowerCase())) return;
      seenNames.add(name.toLowerCase());

      const desc = explicitDesc?.trim()
        || (day.attractionDescriptions && (day.attractionDescriptions[found?.id || ''] || day.attractionDescriptions[name] || day.attractionDescriptions[trimmed]))
        || (found as any)?.detailedDescription?.trim()
        || (found as any)?.shortDescription?.trim()
        || (found as any)?.description?.trim()
        || '';

      list.push({
        id: found?.id || trimmed,
        name,
        category: found?.category,
        duration: found?.duration || (found as any)?.estimatedDuration,
        unesco: found?.unesco,
        description: desc
      });
    };

    // 1. Process from day.attractionIds
    if (day.attractionIds && day.attractionIds.length > 0) {
      day.attractionIds.forEach(id => {
        const desc = day.attractionDescriptions?.[id];
        processItem(id, desc);
      });
    }

    // 2. Process from day.attractionNames
    if (day.attractionNames && day.attractionNames.length > 0) {
      day.attractionNames.forEach(name => {
        const desc = day.attractionDescriptions?.[name];
        processItem(name, desc);
      });
    }

    // 3. Process multi-city circuits
    if (day.isMultiCity && day.cities && day.cities.length > 0) {
      day.cities.forEach(city => {
        if (city.attractionIds && city.attractionIds.length > 0) {
          city.attractionIds.forEach(id => {
            const desc = city.attractionDescriptions?.[id] || day.attractionDescriptions?.[id];
            processItem(id, desc);
          });
        }
        if (city.attractionNames && city.attractionNames.length > 0) {
          city.attractionNames.forEach(name => {
            const desc = city.attractionDescriptions?.[name] || day.attractionDescriptions?.[name];
            processItem(name, desc);
          });
        }
      });
    }

    return list;
  };

  // Helper to retrieve destination description for tour overview
  const getDestinationDescription = React.useCallback((destName: string): string => {
    if (!destName) return '';
    const lower = destName.trim().toLowerCase();

    // 1. Check if any day has destinationDescription for this destination
    for (const d of itinerary.days) {
      if (d.destination && d.destination.trim().toLowerCase() === lower && d.destinationDescription?.trim()) {
        return d.destinationDescription.trim();
      }
      if (d.isMultiCity && d.cities) {
        for (const c of d.cities) {
          if (c.destination && c.destination.trim().toLowerCase() === lower && c.destinationDescription?.trim()) {
            return c.destinationDescription.trim();
          }
        }
      }
    }

    // 2. Check activeDestinations and COMPREHENSIVE_DESTINATIONS
    const found = activeDestinations.find(
      d => d.name.trim().toLowerCase() === lower || d.id.trim().toLowerCase() === lower
    ) || COMPREHENSIVE_DESTINATIONS.find(
      d => d.name.trim().toLowerCase() === lower || d.id.trim().toLowerCase() === lower
    );

    return (found as any)?.shortDescription?.trim()
      || (found as any)?.detailedDescription?.trim()
      || (found as any)?.description?.trim()
      || '';
  }, [itinerary.days, activeDestinations]);

  // Strip bold tags and markdown asterisks from description text so it always renders in normal weight (400)
  const stripBoldFormatting = (text: string): string => {
    if (!text) return '';
    return text
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/<strong>([^<]+)<\/strong>/gi, '$1')
      .replace(/<b>([^<]+)<\/b>/gi, '$1');
  };

  // Helper to render clean bullet points and indented sub-bullet attractions with normal font-weight (400)
  const renderFormattedDescription = (text: string, day?: ItineraryDay) => {
    const daySights = day ? getDaySightseeingDetails(day) : [];
    const renderedSightIds = new Set<string>();

    const normalizeStr = (s: string) =>
      s.toLowerCase().replace(/['’]/g, '').replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();

    const matchSight = (str: string) => {
      const clean = normalizeStr(str);
      if (!clean) return null;

      for (const s of daySights) {
        if (renderedSightIds.has(s.id)) continue;
        const sName = normalizeStr(s.name);
        if (clean === sName || sName === clean) return s;

        // Base name without parentheses e.g. "Amber Fort & Palace (Amer Fort)" -> "Amber Fort & Palace"
        const sBase = normalizeStr(s.name.replace(/\s*\([^)]*\)/g, ''));
        if (sBase && (clean.includes(sBase) || sBase.includes(clean))) return s;

        // First part before & or /
        const firstPart = sBase.split(/[&/]/)[0].trim();
        if (firstPart && firstPart.length > 3 && (clean.includes(firstPart) || firstPart.includes(clean))) return s;

        if (s.id && clean.includes(normalizeStr(s.id))) return s;
      }
      return null;
    };

    const renderSightSubpoint = (sight: { id: string; name: string; unesco?: boolean; description?: string }, key: string | number) => (
      <div key={key} className="sub-bullet-point ml-5 flex items-start gap-1.5 text-slate-700 font-normal">
        <span className="text-amber-600 font-bold text-[11px] leading-tight select-none flex-shrink-0">•</span>
        <div className="flex-1 text-xs text-slate-700 leading-relaxed font-normal">
          <strong 
            className="sightseeing-place-title font-bold text-slate-900" 
            style={{ fontWeight: 700 }}
          >
            {sight.name}
          </strong>
          {sight.unesco && (
            <span 
              className="ml-1.5 text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 align-middle inline-block"
              style={{ fontWeight: 800 }}
            >
              UNESCO
            </span>
          )}
          {sight.description ? (
            <span 
              className="sightseeing-description-text font-normal text-slate-700" 
              style={{ fontWeight: 400 }}
            >
              {' '}– {stripBoldFormatting(sight.description)}
            </span>
          ) : null}
        </div>
      </div>
    );

    const cleanText = stripBoldFormatting(text || '');
    const lines = cleanText.split('\n').map(l => l.trimEnd()).filter(Boolean);

    // If text is empty or has no content, but day has sights, render standard tour bullet with sights indented
    if (lines.length === 0) {
      if (daySights.length === 0) return null;
      return (
        <div className="space-y-1 font-normal">
          <div className="bullet-point flex items-start gap-1.5 text-slate-700 font-normal">
            <span className="text-amber-500 font-bold text-sm leading-tight select-none flex-shrink-0">•</span>
            <span className="flex-1 font-normal text-slate-700 leading-relaxed">
              Proceed for a comprehensive sightseeing tour of {day?.destination || 'the destination'}, visiting prominent landmarks:
            </span>
          </div>
          {daySights.map((s, idx) => {
            renderedSightIds.add(s.id);
            return renderSightSubpoint(s, `empty-sight-${idx}`);
          })}
        </div>
      );
    }

    const hasBullets = lines.some(l => l.trimStart().startsWith('•') || l.trimStart().startsWith('-') || l.trimStart().startsWith('*'));

    if (!hasBullets) {
      return (
        <div className="space-y-1.5 font-normal">
          <p className="whitespace-pre-line font-normal text-slate-700 leading-relaxed">{cleanText}</p>
          {daySights.length > 0 && (
            <div className="space-y-1 font-normal pt-0.5">
              {daySights.map((s, idx) => {
                renderedSightIds.add(s.id);
                return renderSightSubpoint(s, `para-sight-${idx}`);
              })}
            </div>
          )}
        </div>
      );
    }

    const renderedNodes: React.ReactNode[] = [];
    const isOvernight = (str: string) => /overnight\s+stay/i.test(str);

    lines.forEach((line, idx) => {
      const trimmed = line.trimStart();
      const isSubBullet = line.startsWith('  -') || line.startsWith('    -') || line.startsWith('\t-') || (trimmed.startsWith('- ') && !line.startsWith('•'));
      const isMainBullet = trimmed.startsWith('• ') || trimmed.startsWith('•') || trimmed.startsWith('* ');

      if (isSubBullet) {
        const content = trimmed.replace(/^[-*]\s*/, '');
        const matched = matchSight(content);

        if (matched) {
          renderedSightIds.add(matched.id);
          renderedNodes.push(renderSightSubpoint(matched, `sight-${matched.id}-${idx}`));
        } else {
          renderedNodes.push(
            <div key={`sub-${idx}`} className="sub-bullet-point ml-5 flex items-start gap-1.5 text-slate-600 font-normal">
              <span className="text-amber-600 font-bold text-[11px] leading-tight select-none flex-shrink-0">•</span>
              <span className="flex-1 font-normal text-slate-600 leading-relaxed">{content}</span>
            </div>
          );
        }
        return;
      }

      if (isMainBullet) {
        // If this is the overnight stay line, render any remaining unrendered sights before it
        if (isOvernight(trimmed)) {
          const remaining = daySights.filter(s => !renderedSightIds.has(s.id));
          if (remaining.length > 0) {
            remaining.forEach((s, rIdx) => {
              renderedSightIds.add(s.id);
              renderedNodes.push(renderSightSubpoint(s, `remain-sight-${s.id}-${rIdx}`));
            });
          }
        }

        const content = trimmed.replace(/^[•*]\s*/, '');
        renderedNodes.push(
          <div key={`main-${idx}`} className="bullet-point flex items-start gap-1.5 text-slate-700 font-normal">
            <span className="text-amber-500 font-bold text-sm leading-tight select-none flex-shrink-0">•</span>
            <span className="flex-1 font-normal text-slate-700 leading-relaxed">{content}</span>
          </div>
        );
        return;
      }

      renderedNodes.push(
        <p key={`p-${idx}`} className="text-slate-700 font-normal leading-relaxed">
          {line}
        </p>
      );
    });

    // If there are still any unrendered sights at the very end
    const finalRemaining = daySights.filter(s => !renderedSightIds.has(s.id));
    if (finalRemaining.length > 0) {
      finalRemaining.forEach((s, fIdx) => {
        renderedSightIds.add(s.id);
        renderedNodes.push(renderSightSubpoint(s, `final-sight-${s.id}-${fIdx}`));
      });
    }

    return (
      <div className="space-y-1 font-normal">
        {renderedNodes}
      </div>
    );
  };

  // Helper to format meals included line (e.g. "Breakfast", "Breakfast and Dinner", or "NA")
  const formatMealsIncluded = (meals?: DayMealPlan): string => {
    if (!meals) return 'NA';
    const list: string[] = [];
    if (Boolean(meals.breakfast)) list.push('Breakfast');
    if (Boolean(meals.lunch)) list.push('Lunch');
    if (Boolean(meals.dinner)) list.push('Dinner');

    if (list.length === 0) return 'NA';
    if (list.length === 1) return list[0];
    if (list.length === 2) return `${list[0]} and ${list[1]}`;
    return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  };

  // Helper to retrieve authentic photos of key highlight sights and monuments for a day
  const getDayPhotos = React.useCallback((day: ItineraryDay) => {
    // 1. Gather all explicitly selected attraction IDs (including multi-city circuits)
    const attIds: string[] = [...(day.attractionIds || [])];
    if (day.isMultiCity && day.cities) {
      day.cities.forEach(c => {
        if (c.attractionIds && c.attractionIds.length > 0) {
          attIds.push(...c.attractionIds);
        }
      });
    }

    const explicitNames: string[] = Array.isArray(day.attractionNames) ? day.attractionNames : [];

    // Strictly check if ANY attractions are explicitly selected for this day
    const hasExplicitAttractions = attIds.length > 0 || explicitNames.length > 0;
    if (!hasExplicitAttractions) {
      return [];
    }

    const list: { id: string; name: string; image: string; unesco?: boolean }[] = [];
    const seenUrls = new Set<string>();

    // Helper to find attraction by ID, exact name, partial match, or catalog lookup
    const findAttraction = (idOrName: string): { id: string; name: string; image: string; unesco?: boolean } | null => {
      const q = idOrName.toLowerCase().trim();
      if (!q) return null;

      // 1. Exact match on ID or Name
      let att = activeAttractions.find(
        a => a.id.toLowerCase() === q || a.name.toLowerCase() === q
      );

      // 2. StartsWith, Substring or Keyword inclusion match
      if (!att) {
        att = activeAttractions.find(
          a => a.name.toLowerCase().startsWith(q) || q.startsWith(a.name.toLowerCase()) ||
               a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase())
        );
      }

      // 3. Fallback to image from getAttractionImage or override map
      const bestImage = (att && att.image) ? att.image : (getAttractionImage(att?.id || q) || getAttractionImage(att?.name || q) || getAttractionImage(idOrName));
      if (bestImage) {
        return {
          id: att?.id || idOrName,
          name: att?.name || idOrName,
          image: bestImage,
          unesco: att?.unesco
        };
      }
      return null;
    };

    // Match explicitly selected attraction IDs
    for (const id of attIds) {
      const matched = findAttraction(id);
      if (matched && matched.image && !seenUrls.has(matched.image)) {
        seenUrls.add(matched.image);
        list.push(matched);
      }
    }

    // Also match explicitly selected attraction names (if not already matched by ID)
    for (const name of explicitNames) {
      if (list.some(item => item.name.toLowerCase() === name.toLowerCase() || item.id.toLowerCase() === name.toLowerCase())) continue;
      const matched = findAttraction(name);
      if (matched && matched.image && !seenUrls.has(matched.image)) {
        seenUrls.add(matched.image);
        list.push(matched);
      }
    }

    // Also include any day.images (custom photos or destination highlights) if present and not already added
    if (Array.isArray(day.images)) {
      day.images.forEach((imgUrl, imgIdx) => {
        if (imgUrl && !seenUrls.has(imgUrl)) {
          seenUrls.add(imgUrl);
          list.push({
            id: `day-img-${imgIdx}`,
            name: day.destination || 'Destination Highlight',
            image: imgUrl
          });
        }
      });
    }

    // Render ALL destination and attraction photos for the day (no 4-photo cap)
    return list;
  }, [activeAttractions]);

  // Main hero cover image for Page 1 of the itinerary proposal
  const smartCoverImage = React.useMemo(() => {
    // 1. If itinerary has a custom or configured coverImage, respect it immediately
    if (itinerary.coverImage && itinerary.coverImage.trim()) {
      return itinerary.coverImage.trim();
    }

    // 2. Pick the first authentic major attraction/monument photo from the selected tour sights
    for (const day of itinerary.days) {
      const dayPhotos = getDayPhotos(day);
      if (dayPhotos.length > 0 && dayPhotos[0].image) {
        return dayPhotos[0].image;
      }
    }

    // 3. Pick the hero image of the itinerary's starting destination
    const firstDestName = itinerary.days[0]?.destination ||
      (itinerary.days[0]?.isMultiCity && itinerary.days[0]?.cities?.[0]?.destination) ||
      'Delhi';

    const matchedDest = activeDestinations.find(
      d => d.name.toLowerCase() === firstDestName.toLowerCase() ||
           d.id.toLowerCase() === firstDestName.toLowerCase()
    );

    if (matchedDest?.heroImage) {
      return matchedDest.heroImage;
    }

    // 4. Default Taj Mahal iconic cover
    return 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80';
  }, [itinerary.coverImage, itinerary.days, activeDestinations, getDayPhotos]);

  // Continuous flow layout: daily schedule flows continuously across pages without artificial chunking

  // Handle inline edits
  const updateField = (field: keyof Itinerary, val: any) => {
    setItinerary(prev => ({ ...prev, [field]: val }));
  };

  const handleSaveInline = () => {
    onSave(itinerary);
    setIsInlineEditMode(false);
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Trigger booking confirmation
  const handleConfirmClick = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
    setItinerary(prev => ({
      ...prev,
      status: 'Confirmed',
      confirmedAt: new Date().toISOString()
    }));
    onConfirmBooking(itinerary.id);
  };

  // Direct PDF Download via native discrete A4 pages rendering
  const handleExportPdf = async () => {
    if (!previewContainerRef.current) return;
    setIsExporting(true);

    try {
      const sanitizedName = (itinerary.tourName || 'Tour')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .replace(/-+/g, '-');
      const filename = `${itinerary.referenceNumber}_${sanitizedName}_Proposal.pdf`;

      const { exportElementToPdf } = await import('@/lib/pdf-export');
      await exportElementToPdf(previewContainerRef.current, filename);
    } catch (e) {
      console.error('PDF export failed, print fallback executed', e);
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
          message="Generating A4 PDF Proposal"
          subtext="Formatting discrete A4 pages with high-resolution imagery. Please wait..."
        />
      )}
      
      {/* Top Floating Control Bar (Hidden in Print) */}
      <div className="no-print bg-[#151521] text-white p-4 rounded-2xl shadow-xl flex flex-wrap items-center justify-between gap-4 border border-[#26214F]">
        
        {/* Left: Back & Tour Meta */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition flex items-center gap-1 text-xs"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-amber-300">
                {itinerary.referenceNumber}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                itinerary.status === 'Confirmed'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>
                {itinerary.status}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate max-w-[130px] sm:max-w-[220px]">
              {itinerary.clientName}
            </p>
          </div>
        </div>

        {/* Center: Zoom and Inline Editing Toggle */}
        <div className="flex items-center gap-2">
          {/* Zoom controls hidden on small mobile to give room for primary actions */}
          <div className="hidden md:flex items-center gap-1 bg-[#26214F]/60 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setZoomLevel(Math.max(60, zoomLevel - 10))}
              className="p-1 rounded text-slate-300 hover:text-white"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-1.5 text-amber-200">{zoomLevel}%</span>
            <button
              onClick={() => setZoomLevel(Math.min(140, zoomLevel + 10))}
              className="p-1 rounded text-slate-300 hover:text-white"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Inline Edit Toggle */}
          <button
            onClick={() => setIsInlineEditMode(!isInlineEditMode)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              isInlineEditMode
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Edit3 className="w-3 h-3" />
            <span>{isInlineEditMode ? 'Exit Inline' : 'Inline Edit'}</span>
          </button>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center flex-wrap gap-2">
          
          {isInlineEditMode ? (
            <button
              onClick={handleSaveInline}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition"
            >
              <Save className="w-3.5 h-3.5" />
              Save Changes
            </button>
          ) : (
            <>
              {/* Confirm Booking CTA */}
              {itinerary.status !== 'Confirmed' ? (
                <button
                  onClick={handleConfirmClick}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-bold text-xs shadow-sm transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirm Booking
                </button>
              ) : (
                <button
                  onClick={() => onGenerateVoucher(itinerary.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 text-xs font-semibold transition"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  View Voucher ({getVoucherReferenceNumber(itinerary.referenceNumber)})
                </button>
              )}

              {/* Hotel Visibility Toggle */}
              <button
                onClick={() => {
                  const updated = { ...itinerary, includeHotels: itinerary.includeHotels === false ? true : false };
                  setItinerary(updated);
                  onSave(updated);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                  itinerary.includeHotels !== false
                    ? 'bg-indigo-600/30 hover:bg-indigo-600/40 text-indigo-200 border-indigo-400/40'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300 border-white/20'
                }`}
                title="Toggle hotel sections across the generated itinerary"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Hotels: {itinerary.includeHotels !== false ? 'Included' : 'Not Included'}</span>
              </button>

              {/* Edit Full Form */}
              <button
                onClick={onEdit}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Form Edit</span>
              </button>

              {/* Duplicate */}
              <button
                onClick={() => onDuplicate(itinerary.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>

              {/* Print Vector A4 */}
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
                title="Print Vector A4 PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Print / A4</span>
              </button>

              {/* Download PDF file */}
              <button
                onClick={handleExportPdf}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition active:scale-95 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-slate-950" />
                <span>{isExporting ? 'Generating A4 PDF...' : 'Download A4 PDF'}</span>
              </button>
            </>
          )}

        </div>
      </div>

      {/* Success Notification */}
      {saveSuccessNotice && (
        <div className="no-print p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Itinerary changes successfully saved and updated.</span>
        </div>
      )}

      {/* Inline Editing Guide */}
      {isInlineEditMode && (
        <div className="no-print p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Inline Editing Active: Click directly on tour titles, dates, descriptions, and notes on the document to edit them. Click &quot;Save Changes&quot; when done.</span>
          </div>
          <button onClick={handleSaveInline} className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-md">
            Save Changes
          </button>
        </div>
      )}

      {/* Mobile Swipe Hint */}
      <div className="sm:hidden px-4 text-center mb-3">
        <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200 rounded-lg py-1.5 px-3">
          💡 Swipe horizontally to pan A4 pages, or tap <strong>Download A4 PDF</strong> above.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* FIXED A4 DOCUMENT CONTAINER (794px × 1123px - Standard A4 96 DPI) */}
      {/* ========================================================================= */}
      <div className="flex justify-center w-full max-w-full overflow-x-hidden p-1 sm:p-4">
        <div
          ref={previewContainerRef}
          style={{ 
            transform: `scale(${zoomLevel / 100})`, 
            transformOrigin: 'top center',
            width: '100%',
            maxWidth: '794px'
          }}
          className="bg-slate-100 shadow-2xl transition-transform space-y-6 print:space-y-0 print:shadow-none print:transform-none min-w-0"
        >
          
          {/* ===================================================================== */}
          {/* PAGE 1: COVER PAGE (Fixed A4: 794px × 1123px) */}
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
              const totalConnectingLegs = hasTransitSection
                ? deduplicatedFlights.reduce(
                    (sum, fl) =>
                      sum +
                      ((fl.transitType || 'flight') === 'flight' &&
                      fl.isConnecting &&
                      Array.isArray(fl.connectingLegs)
                        ? fl.connectingLegs.length
                        : 0),
                    0
                  )
                : 0;
              const connectingCards = hasTransitSection
                ? deduplicatedFlights.filter(
                    (fl) =>
                      (fl.transitType || 'flight') === 'flight' &&
                      fl.isConnecting &&
                      Array.isArray(fl.connectingLegs) &&
                      fl.connectingLegs.length > 0
                  ).length
                : 0;
              const directCards = hasTransitSection ? deduplicatedFlights.length - connectingCards : 0;
              const flightRowsCount = connectingCards + Math.ceil(directCards / 2);

              const heroHeightClass = !hasTransitSection
                ? 'h-[320px] max-h-[340px]'
                : totalConnectingLegs === 0 && flightRowsCount <= 1
                ? 'h-[235px] max-h-[260px]'
                : totalConnectingLegs <= 2 && flightRowsCount <= 2
                ? 'h-[170px] max-h-[200px]'
                : 'h-[135px] max-h-[160px]';

              return (
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-center justify-between border-b-2 border-[#151521] pb-3 mb-2">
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
                        <p className="text-[10px] text-[#9899A1] font-medium tracking-wide">
                          {settings?.tagline || ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[9px] uppercase font-bold tracking-widest text-[#9899A1]">
                        Itinerary Proposal Reference
                      </div>
                      <div className="font-mono text-sm font-black text-[#26214F]">
                        {itinerary.referenceNumber}
                      </div>
                    </div>
                  </div>

                  {/* Tour Titles */}
                  <div className="space-y-1">
                    <div className="inline-block px-2.5 py-0.5 rounded bg-[#26214F] text-amber-300 font-bold text-[10px] uppercase tracking-widest">
                      Custom Tailored Itinerary
                    </div>

                    {isInlineEditMode ? (
                      <input
                        type="text"
                        value={itinerary.tourName}
                        onChange={(e) => updateField('tourName', e.target.value)}
                        className="text-2xl font-black text-[#151521] tracking-tight border-b-2 border-amber-500 w-full bg-amber-50 px-2 py-1"
                      />
                    ) : (
                      <h1 className="text-2xl font-black text-[#151521] tracking-tight leading-tight">
                        {itinerary.tourName.toUpperCase()}
                      </h1>
                    )}

                    <p className="text-xs font-semibold tracking-wider text-[#26214F] uppercase">
                      {routeSubtitle}
                    </p>
                  </div>

                  {/* Top Hero / Destination Photo with Dynamic Height */}
                  <div className={`rounded-xl overflow-hidden shadow-md border border-slate-200 relative group ${heroHeightClass}`}>
                    <SafeImage src={smartCoverImage} alt={itinerary.tourName || "Tour Destination"} className="w-full h-full object-cover" />
                    {isInlineEditMode && (
                      <div className="absolute bottom-2 right-2 bg-slate-900/90 backdrop-blur-xs text-white text-[10px] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-md border border-slate-700">
                        <span className="font-semibold text-amber-300">Cover URL:</span>
                        <input
                          type="text"
                          value={itinerary.coverImage || ''}
                          onChange={(e) => updateField('coverImage', e.target.value)}
                          placeholder="Paste custom cover image link"
                          className="text-[10px] bg-slate-800 text-white border border-slate-600 rounded px-1.5 py-0.5 w-52 focus:outline-hidden focus:border-amber-400"
                        />
                      </div>
                    )}
                  </div>

                  {/* Grouped Client Summary, Packs/Guests & Flights Block */}
                  <div className="space-y-2.5 break-inside-avoid">
                    {/* Key Facts / Client Header Summary Grid */}
                    <div className="grid grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
                          Prepared For
                        </span>
                        {isInlineEditMode ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={itinerary.clientName}
                              onChange={(e) => updateField('clientName', e.target.value)}
                              placeholder="Client Name"
                              className="w-full text-xs font-bold text-slate-900 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                            />
                            <input
                              type="text"
                              value={itinerary.clientPhone}
                              onChange={(e) => updateField('clientPhone', e.target.value)}
                              placeholder="Phone Number"
                              className="w-full text-[10px] text-slate-700 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                            />
                            <input
                              type="text"
                              value={itinerary.clientEmail || ''}
                              onChange={(e) => updateField('clientEmail', e.target.value)}
                              placeholder="Email ID"
                              className="w-full text-[10px] text-slate-700 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900 truncate">
                              {itinerary.clientName || 'Valued Guests'}
                            </div>
                            {itinerary.clientPhone && (
                              <div className="text-[10px] text-slate-600 font-medium flex items-center gap-1 mt-0.5 truncate" title={itinerary.clientPhone}>
                                <Phone className="w-2.5 h-2.5 text-slate-400 flex-shrink-0" />
                                <span>{itinerary.clientPhone}</span>
                              </div>
                            )}
                            {itinerary.clientEmail && (
                              <div className="text-[10px] text-slate-600 font-medium flex items-center gap-1 mt-0.5 truncate" title={itinerary.clientEmail}>
                                <Mail className="w-2.5 h-2.5 text-slate-400 flex-shrink-0" />
                                <span>{itinerary.clientEmail}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
                          Travel Dates
                        </span>
                        {isInlineEditMode ? (
                          <div className="space-y-1">
                            <input
                              type="date"
                              value={itinerary.startDate || ''}
                              onChange={(e) => updateField('startDate', e.target.value)}
                              className="w-full text-[10px] font-bold text-slate-900 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                            />
                            <input
                              type="date"
                              value={itinerary.endDate || ''}
                              onChange={(e) => updateField('endDate', e.target.value)}
                              className="w-full text-[10px] font-bold text-slate-900 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                            />
                          </div>
                        ) : (
                          <div className="font-bold text-slate-900">
                            {itinerary.datesNotConfirmed
                              ? 'To Be Confirmed'
                              : `${formatDateDMY(itinerary.startDate)} to ${formatDateDMY(itinerary.endDate)}`}
                          </div>
                        )}
                      </div>

                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
                          Duration
                        </span>
                        <div className="font-bold text-slate-900">
                          {itinerary.durationText}
                        </div>
                      </div>

                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold block mb-0.5">
                          Vehicle Standard
                        </span>
                        {isInlineEditMode ? (
                          <input
                            type="text"
                            value={itinerary.vehicleDisplay || ''}
                            onChange={(e) => updateField('vehicleDisplay', e.target.value)}
                            placeholder="Vehicle Standard"
                            className="w-full text-xs font-bold text-slate-900 border-b border-amber-500 bg-amber-50 px-1 py-0.5"
                          />
                        ) : (
                          <div
                            className="font-bold text-slate-900 line-clamp-2 leading-snug"
                            title={itinerary.vehicleDisplay || (itinerary.vehicleBrand === 'Vehicle Not Selected Yet' ? 'Vehicle Not Selected Yet' : `${itinerary.vehicleBrand} ${itinerary.vehicleModel}`)}
                          >
                            {itinerary.vehicleDisplay?.trim() || (itinerary.vehicleBrand === 'Vehicle Not Selected Yet'
                              ? 'Vehicle Not Selected Yet'
                              : `${itinerary.vehicleBrand} ${itinerary.vehicleModel}`)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Packs / Guests Summary */}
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
                      {itinerary.hotelTiersEnabled && (
                        <div className="flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-lg text-[10px]">
                          <span className="text-slate-300">Quote Tier:</span>
                          {(['3_star', '4_star', '5_star'] as HotelStarTier[]).filter(t => {
                            const enabled = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
                            if (t === '3_star') return enabled.star3 !== false;
                            if (t === '4_star') return enabled.star4 !== false;
                            if (t === '5_star') return enabled.star5 !== false;
                            return true;
                          }).map(t => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => handleSwitchTier(t)}
                              className={`px-1.5 py-0.5 rounded font-bold transition ${
                                (itinerary.selectedHotelTier || '4_star') === t
                                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {t === '3_star' ? '3★' : t === '4_star' ? '4★' : '5★'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Confirmed Travel Details & Tickets (Flight Details grouped on Page 1) */}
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
                                    {fl.pnr && (
                                      <span className="font-mono text-[10px] font-bold text-slate-700">
                                        {mode === 'bus' ? 'Ticket: ' : 'PNR: '}{fl.pnr}
                                      </span>
                                    )}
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
                                    {/* Leg 1 Card (Rendered once, never repeated) */}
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

                                {fl.baggage && (
                                  <div className="text-[9px] text-slate-400">
                                    {mode === 'bus' ? 'Coach / Bags: ' : mode === 'train' ? 'Class: ' : 'Baggage: '}{fl.baggage}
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

            {/* Pinned Page 1 Footer (Screen Preview Only) */}
            <div className="proposal-inner-footer pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0 mt-auto print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#151521]">{settings?.companyName || "Lobo's Travel Wizard"}</span>
                <span>·</span>
                <span>{settings?.phones?.[0] || '+91 9811240072'}</span>
                <span>·</span>
                <span>{settings?.website || 'lobostravelwizard.com'}</span>
              </div>
              <div className="font-mono">Ref: {itinerary.referenceNumber}</div>
              <div>Proposal Cover</div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* CONTINUOUS DAILY SIGHTSEEING SCHEDULE */}
          {/* ===================================================================== */}
          <div
            className="proposal-section daily-schedule-page bg-white text-[#151521] border border-slate-200 relative font-sans flex flex-col justify-between px-5 py-7 sm:px-[48px] sm:py-[42px] overflow-x-hidden"
            style={{ width: '100%', maxWidth: '794px', minHeight: '1123px', boxSizing: 'border-box' }}
          >
            <div className="flex-1 flex flex-col justify-start pb-6 print-content-container">
              {/* Top Page Header */}
              <div className="day-schedule-header flex items-center justify-between border-b border-slate-200 pb-3 mb-4 shrink-0">
                <div>
                  <h3 className="text-sm font-black tracking-tight text-[#151521] uppercase">
                    Daily Sightseeing & Travel Schedule
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {itinerary.tourName} · {itinerary.days.length} Days Comprehensive Itinerary
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-[#26214F]">
                    {itinerary.referenceNumber}
                  </span>
                </div>
              </div>

              {/* Day Cards */}
              <div className="space-y-4 pb-2">
                {itinerary.days.map((day, dayIndex) => (
                  <div 
                    key={day.id} 
                    className="itinerary-day-card rounded-xl border border-slate-200 p-4 space-y-3 bg-white shadow-2xs"
                    style={{
                      pageBreakInside: 'auto',
                      breakInside: 'auto',
                    }}
                  >
                    {/* Day Card Header Bar */}
                    <div className="day-card-header flex items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {/* Day Number Badge & Dynamic Date Pill */}
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#151521] text-amber-300 font-black text-xs flex items-center justify-center whitespace-nowrap shadow-2xs">
                            Day {day.dayNumber}
                          </span>
                          {!itinerary.datesNotConfirmed && itinerary.startDate ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/70 border border-amber-300/70 text-amber-950 font-bold text-[11px] whitespace-nowrap shadow-2xs">
                              <Calendar className="w-3 h-3 text-amber-600 flex-shrink-0" />
                              <span>{formatDayDate(itinerary.startDate, day.dayNumber)}</span>
                            </span>
                          ) : itinerary.datesNotConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold text-[10px] whitespace-nowrap">
                              <span>Date TBD</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          {isInlineEditMode || editingDayTitleId === day.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={day.title !== undefined ? day.title : getDayMainHeading(day)}
                                onChange={(e) => handleUpdateDayTitle(dayIndex, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const updated = handleUpdateDayTitle(dayIndex, (e.target as HTMLInputElement).value);
                                    onSave(updated);
                                    setEditingDayTitleId(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingDayTitleId(null);
                                  }
                                }}
                                onBlur={(e) => {
                                  if (editingDayTitleId === day.id) {
                                    const updated = handleUpdateDayTitle(dayIndex, e.target.value);
                                    onSave(updated);
                                    setEditingDayTitleId(null);
                                  }
                                }}
                                autoFocus={editingDayTitleId === day.id}
                                className="font-black text-sm text-slate-900 leading-tight w-full bg-amber-50 border-b-2 border-amber-500 px-1.5 py-0.5 rounded focus:outline-none"
                                placeholder={getDayMainHeading(day)}
                              />
                              {editingDayTitleId === day.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSave(itinerary);
                                    setEditingDayTitleId(null);
                                  }}
                                  className="no-print p-1 rounded bg-amber-500 text-slate-950 hover:bg-amber-400 text-[10px] font-bold cursor-pointer"
                                  title="Save day title"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 group/daytitle">
                              <h4 
                                onClick={() => setEditingDayTitleId(day.id)}
                                className="font-black text-sm text-slate-900 leading-tight cursor-pointer hover:text-amber-800 transition"
                                title="Click to edit day title"
                              >
                                {getDayMainHeading(day)}
                              </h4>
                              <button
                                type="button"
                                onClick={() => setEditingDayTitleId(day.id)}
                                className="no-print opacity-0 group-hover/daytitle:opacity-100 p-0.5 text-slate-400 hover:text-amber-600 rounded transition cursor-pointer"
                                title="Edit Day Title"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          {(() => {
                            const isDepartureActive = Boolean(day.departureDetails?.enabled);
                            const dep = day.departureDetails;
                            const isTrain = dep?.transitType === 'train' || dep?.point === 'Railway Station';
                            const isBus = dep?.transitType === 'bus' || dep?.point === 'Bus Terminal';
                            const rawNum = dep?.flightOrTrainNumber?.trim() || '';
                            const cleanNum = rawNum.replace(/^(flight|train|bus)\s*/i, '').trim();
                            const numLabel = cleanNum ? (isTrain ? `Train ${cleanNum}` : isBus ? `Bus ${cleanNum}` : `Flight ${cleanNum}`) : rawNum;

                            const dayDestText = getDayDestinationsText(day);

                            return (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                                {!isDepartureActive && day.overnightLocation && hasAccommodations && !day.excludeHotel && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                                    <Building2 className="w-3 h-3 text-slate-500 flex-shrink-0" />
                                    <span>Overnight: {day.overnightLocation}</span>
                                  </span>
                                )}
                                {isDepartureActive && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-medium">
                                    <span>Drop-off: {day.departureDetails?.point || 'Airport / Station'}</span>
                                    {numLabel ? ` (${numLabel})` : ''}
                                    {day.departureDetails?.departureTime ? ` at ${day.departureDetails.departureTime}` : ''}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* Day 1 Arrival Banner if enabled */}
                    {day.dayNumber === 1 && day.arrivalDetails?.enabled && (() => {
                      const arr = day.arrivalDetails;
                      const isTrain = arr.transitType === 'train' || arr.point === 'Railway Station';
                      const isBus = arr.transitType === 'bus' || arr.point === 'Bus Terminal';
                      const isTransfer = arr.point === 'Hotel Pickup' || arr.point === 'City Center' || arr.point === 'Other';
                      const rawNum = arr.flightOrTrainNumber?.trim() || '';
                      const cleanNum = rawNum.replace(/^(flight|train|bus)\s*/i, '').trim();
                      const numLabel = cleanNum ? (isTrain ? `Train ${cleanNum}` : isBus ? `Bus ${cleanNum}` : `Flight ${cleanNum}`) : rawNum;

                      return (
                        <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs flex items-center justify-between text-indigo-950">
                          <div className="flex items-center gap-2">
                            {isTransfer ? (
                              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                            ) : isTrain ? (
                              <Train className="w-3.5 h-3.5 text-indigo-600" />
                            ) : isBus ? (
                              <Bus className="w-3.5 h-3.5 text-indigo-600" />
                            ) : (
                              <Plane className="w-3.5 h-3.5 text-indigo-600" />
                            )}
                            <span className="font-bold">{isTransfer ? 'Pick-up' : 'Arrival'}: {arr.pickupLocation || arr.point}</span>
                            {!isTransfer && numLabel && (
                              <span className="text-[11px] font-mono text-indigo-800">
                                ({numLabel})
                              </span>
                            )}
                            {arr.arrivalTime && (
                              <span className="text-[11px] text-indigo-700">
                                at {arr.arrivalTime}
                              </span>
                            )}
                          </div>
                          {itinerary.includeHotels !== false && !day.excludeHotel && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-200/60 text-indigo-900">
                              {arr.checkInTiming === 'after_sightseeing' ? 'Check-in After Tour' : 'Hotel Check-in First'}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    {/* Final Day Departure Banner if enabled */}
                    {day.departureDetails?.enabled && (() => {
                      const dep = day.departureDetails;
                      const isTrain = dep.transitType === 'train' || dep.point === 'Railway Station';
                      const isBus = dep.transitType === 'bus' || dep.point === 'Bus Terminal';
                      const isTransfer = dep.point === 'Hotel Drop' || dep.point === 'City Center' || dep.point === 'Other';
                      const rawNum = dep.flightOrTrainNumber?.trim() || '';
                      const cleanNum = rawNum.replace(/^(flight|train|bus)\s*/i, '').trim();
                      const numLabel = cleanNum ? (isTrain ? `Train ${cleanNum}` : isBus ? `Bus ${cleanNum}` : `Flight ${cleanNum}`) : rawNum;

                      return (
                        <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs flex items-center justify-between text-sky-950">
                          <div className="flex items-center gap-2">
                            {isTransfer ? (
                              <MapPin className="w-3.5 h-3.5 text-sky-600" />
                            ) : isTrain ? (
                              <Train className="w-3.5 h-3.5 text-sky-600" />
                            ) : isBus ? (
                              <Bus className="w-3.5 h-3.5 text-sky-600" />
                            ) : (
                              <Plane className="w-3.5 h-3.5 text-sky-600" />
                            )}
                            <span className="font-bold">{isTransfer ? 'Drop-off' : 'Departure / Drop'}: {dep.dropLocation || dep.point}</span>
                            {!isTransfer && numLabel && (
                              <span className="text-[11px] font-mono text-sky-800">
                                ({numLabel})
                              </span>
                            )}
                            {dep.departureTime && (
                              <span className="text-[11px] text-sky-700">
                                at {dep.departureTime}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-200/60 text-sky-900">
                            {isTransfer ? 'Scheduled Drop-off' : 'Return Transfer'}
                          </span>
                        </div>
                      );
                    })()}

                    {/* Multi-City Circuit Legs Banner (Car, Flight, Train) */}
                    {day.isMultiCity && day.cities && day.cities.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200 text-xs space-y-1.5">
                        <span className="font-bold text-purple-950 block text-[10px] uppercase tracking-wider">
                          Multi-City Circuit Route:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-purple-900 font-medium">
                          {day.cities.map((city, cIdx) => (
                            <React.Fragment key={city.id || cIdx}>
                              <span className="bg-white px-2 py-0.5 rounded border border-purple-200 font-semibold text-slate-800">
                                {city.destination}
                                {city.checkOut && ' (Check-Out)'}
                                {city.checkIn && ' (Check-In)'}
                              </span>

                              {/* Inter-city transit between cities */}
                              {cIdx < day.cities!.length - 1 && (
                                <>
                                  {city.transitType === 'flight' ? (
                                    <span className="text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 font-bold text-[10px]">
                                      <Plane className="w-3 h-3 text-indigo-600" />
                                      <span>Flight {city.flightToNext?.airline ? `${city.flightToNext.airline} ` : ''}{city.flightToNext?.flightNumber || ''}</span>
                                      {city.flightToNext?.departureTime && (
                                        <span className="text-indigo-950 font-normal">({city.flightToNext.departureTime} → {city.flightToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'train' ? (
                                    <span className="text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1 font-bold text-[10px]">
                                      <Train className="w-3 h-3 text-emerald-600" />
                                      <span>Train {city.trainToNext?.trainName || ''} {city.trainToNext?.trainNumber || ''}</span>
                                      {city.trainToNext?.departureTime && (
                                        <span className="text-emerald-950 font-normal">({city.trainToNext.departureTime} → {city.trainToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'bus' ? (
                                    <span className="text-amber-800 bg-white px-2 py-0.5 rounded border border-amber-300 flex items-center gap-1 font-bold text-[10px]">
                                      <Bus className="w-3 h-3 text-amber-600" />
                                      <span>Bus {city.busToNext?.operator || ''} {city.busToNext?.busNumber || ''}</span>
                                      {city.busToNext?.departureTime && (
                                        <span className="text-amber-950 font-normal">({city.busToNext.departureTime} → {city.busToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'cruise' ? (
                                    <span className="text-teal-800 bg-white px-2 py-0.5 rounded border border-teal-300 flex items-center gap-1 font-bold text-[10px]">
                                      <Ship className="w-3 h-3 text-teal-600" />
                                      <span>Cruise {city.cruiseToNext?.cruiseLine ? `${city.cruiseToNext.cruiseLine} ` : ''}{city.cruiseToNext?.vesselName || ''}</span>
                                      {city.cruiseToNext?.departureTime && (
                                        <span className="text-teal-950 font-normal">({city.cruiseToNext.departureTime} → {city.cruiseToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'ferry' ? (
                                    <span className="text-cyan-800 bg-white px-2 py-0.5 rounded border border-cyan-300 flex items-center gap-1 font-bold text-[10px]">
                                      <Sailboat className="w-3 h-3 text-cyan-600" />
                                      <span>Ferry {city.ferryToNext?.operator ? `${city.ferryToNext.operator} ` : ''}{city.ferryToNext?.vesselName || ''}</span>
                                      {city.ferryToNext?.departureTime && (
                                        <span className="text-cyan-950 font-normal">({city.ferryToNext.departureTime} → {city.ferryToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'toy_train' ? (
                                    <span className="text-orange-800 bg-white px-2 py-0.5 rounded border border-orange-300 flex items-center gap-1 font-bold text-[10px]">
                                      <TrainTrack className="w-3 h-3 text-orange-600" />
                                      <span>Toy Train {city.toyTrainToNext?.trainName || ''} {city.toyTrainToNext?.trainNumber || ''}</span>
                                      {city.toyTrainToNext?.departureTime && (
                                        <span className="text-orange-950 font-normal">({city.toyTrainToNext.departureTime} → {city.toyTrainToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : city.transitType === 'seaplane' ? (
                                    <span className="text-sky-800 bg-white px-2 py-0.5 rounded border border-sky-300 flex items-center gap-1 font-bold text-[10px]">
                                      <PlaneTakeoff className="w-3 h-3 text-sky-600" />
                                      <span>Seaplane {city.seaplaneToNext?.operator ? `${city.seaplaneToNext.operator} ` : ''}{city.seaplaneToNext?.flightNumber || ''}</span>
                                      {city.seaplaneToNext?.departureTime && (
                                        <span className="text-sky-950 font-normal">({city.seaplaneToNext.departureTime} → {city.seaplaneToNext.arrivalTime || ''})</span>
                                      )}
                                    </span>
                                  ) : (
                                    <span className="text-amber-800 bg-white px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1 font-semibold text-[10px]">
                                      <Car className="w-3 h-3 text-amber-600" />
                                      <span>Drive{city.driveToNext?.routeVia ? ` via ${city.driveToNext.routeVia}` : ''}</span>
                                    </span>
                                  )}
                                  <span className="text-purple-400 font-bold">➔</span>
                                </>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Inter-City Transfer Banner if single destination with different overnight */}
                    {!day.isMultiCity && day.transfer && (
                      <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] flex items-center gap-1.5 font-semibold text-amber-950">
                        <Car className="w-3.5 h-3.5 text-amber-600" />
                        <span>Inter-City Transfer: {day.transfer.from} → {day.transfer.to}</span>
                      </div>
                    )}

                    {/* Unified Day Schedule & Activities (with merged sightseeing subpoints) */}
                    {(Boolean(day.description && day.description.trim()) || getDaySightseeingDetails(day).length > 0) && (
                      <div className="day-activities-section space-y-1.5 pt-0.5">
                        <div className="flex items-center gap-1.5 border-b border-slate-100 pb-1">
                          <Compass className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            Day Schedule & Activities:
                          </span>
                        </div>
                        <div className="day-description text-xs text-slate-700 leading-relaxed font-sans font-normal">
                          {renderFormattedDescription(ensureOvernightStayText(day.description || '', day), day)}
                        </div>
                      </div>
                    )}

                    {/* Dedicated Meals Included Text Line */}
                    <div className="text-xs text-slate-800 font-sans">
                      <span className="font-bold text-slate-900">Meals Included:</span>{' '}
                      <span className="font-medium text-slate-700">{formatMealsIncluded(day.meals)}</span>
                    </div>

                    {/* Key Highlight Attractions & Monuments Photos Grid (Strictly Square 1:1 Images) */}
                    {(() => {
                      const dayPhotos = getDayPhotos(day);
                      if (dayPhotos.length === 0) return null;
                      const photoDim = 110;

                      return (
                        <div className="pt-1">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                              <Camera className="w-3 h-3 text-amber-600" />
                              Featured Sightseeing Highlights & Monuments:
                            </span>
                            <span className="text-[9px] text-slate-400 font-medium">
                              {dayPhotos.length} {dayPhotos.length === 1 ? 'Site' : 'Sites'} Photographed
                            </span>
                          </div>
                          <div className="flex flex-wrap items-start gap-2.5">
                            {dayPhotos.map((photo, pIdx) => (
                              <div 
                                key={photo.id || pIdx} 
                                className="monument-photo-card rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex flex-col shadow-2xs group flex-shrink-0"
                                style={{ width: `${photoDim}px`, breakInside: 'avoid', pageBreakInside: 'avoid' }}
                              >
                                <div 
                                  className="relative bg-slate-200 overflow-hidden"
                                  style={{ 
                                    width: `${photoDim}px`, 
                                    height: `${photoDim}px`,
                                    minWidth: `${photoDim}px`,
                                    minHeight: `${photoDim}px`,
                                    maxWidth: `${photoDim}px`,
                                    maxHeight: `${photoDim}px`
                                  }}
                                >
                                  <SafeImage src={photo.image} alt={photo.name} loading="eager" className="w-full h-full object-cover block transition duration-300 group-hover:scale-105" 
                                    style={{ 
                                      width: `${photoDim}px`, 
                                      height: `${photoDim}px`,
                                      minWidth: `${photoDim}px`,
                                      minHeight: `${photoDim}px`,
                                      maxWidth: `${photoDim}px`,
                                      maxHeight: `${photoDim}px`,
                                      objectFit: 'cover'
                                    }}
                                  />
                                  {photo.unesco && (
                                    <span className="absolute top-1 left-1 bg-amber-500 text-slate-950 font-black text-[7px] px-1.5 py-0.5 rounded shadow leading-none">
                                      UNESCO
                                    </span>
                                  )}
                                </div>
                                <div 
                                  className="p-1 px-1.5 bg-white text-[10px] font-semibold text-slate-800 truncate" 
                                  title={photo.name}
                                  style={{ width: `${photoDim}px` }}
                                >
                                  {photo.name}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Hotel & Night Stay (Completely omitted when Departure is active or Hotel is Excluded or No Accommodations Added) */}
                    {hasAccommodations && !day.departureDetails?.enabled && !day.excludeHotel && (() => {
                      const activeTierKey = itinerary.selectedHotelTier === '3_star' ? 'threeStar' : itinerary.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
                      const tierHotel = itinerary.hotelTiersEnabled
                        ? (day.hotelTiers?.[activeTierKey] || day.categoryWiseHotels?.[activeTierKey]?.[0])
                        : undefined;
                      const dayHotel = (tierHotel?.name?.trim() ? tierHotel : null) || day.hotel || tierHotel;
                      return (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] flex items-center justify-between text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                            <span>
                              <strong>Hotel:</strong> {dayHotel?.name || `Partner Hotel in ${day.overnightLocation}`} ({dayHotel?.roomCategory || 'Deluxe Room'})
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-medium">
                            {dayHotel?.mealPlan || 'Breakfast Included (CP)'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>

              {/* ===================================================================== */}
              {/* COMMERCIALS, INCLUSIONS & TOUR GUIDELINES (Flows Immediately After Days) */}
              {/* ===================================================================== */}
              <div className="space-y-5 pt-8 mt-6 border-t-2 border-slate-200">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-black tracking-tight text-[#151521] uppercase">
                    {!hasAccommodations ? 'Inclusions, Commercials & Tour Guidelines' : 'Accommodations, Inclusions & Tour Guidelines'}
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {!hasAccommodations ? 'Comprehensive commercial terms and contractual inclusions' : 'Comprehensive commercial terms, hotel schedule, and contractual inclusions'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-[#26214F]">
                    {itinerary.referenceNumber}
                  </span>
                </div>
              </div>

              {/* Confirmed Hotels Matrix Table */}
              {hasAccommodations && (
                <div className="space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                      Hotel Accommodations Plan
                    </span>
                    {itinerary.hotelTiersEnabled && (
                      <div className="flex items-center gap-1 text-[10px]">
                        <span className="text-slate-500 font-semibold">View Options:</span>
                        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setHotelMatrixView('matrix')}
                            className={`px-2 py-0.5 rounded font-bold transition ${
                              hotelMatrixView === 'matrix' ? 'bg-[#151521] text-amber-300 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            All Tiers Matrix
                          </button>
                          {itinerary.enabledHotelTiers?.star3 !== false && (
                            <button
                              type="button"
                              onClick={() => { setHotelMatrixView('3_star'); handleSwitchTier('3_star'); }}
                              className={`px-2 py-0.5 rounded font-bold transition ${
                                hotelMatrixView === '3_star' ? 'bg-amber-500 text-slate-950 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              3★ Comfort
                            </button>
                          )}
                          {itinerary.enabledHotelTiers?.star4 !== false && (
                            <button
                              type="button"
                              onClick={() => { setHotelMatrixView('4_star'); handleSwitchTier('4_star'); }}
                              className={`px-2 py-0.5 rounded font-bold transition ${
                                hotelMatrixView === '4_star' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              4★ Deluxe
                            </button>
                          )}
                          {itinerary.enabledHotelTiers?.star5 !== false && (
                            <button
                              type="button"
                              onClick={() => { setHotelMatrixView('5_star'); handleSwitchTier('5_star'); }}
                              className={`px-2 py-0.5 rounded font-bold transition ${
                                hotelMatrixView === '5_star' ? 'bg-purple-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              5★ Luxury
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {itinerary.hotelTiersEnabled && hotelMatrixView === 'matrix' ? (
                    /* Multi-Tier Side-by-Side Matrix Table */
                    <div className="rounded-lg border border-slate-200 w-full overflow-x-hidden print:overflow-visible">
                      <table className="w-full text-left text-xs hotel-accommodations-table">
                        <thead className="bg-[#151521] text-amber-300 font-semibold text-[11px]">
                          <tr>
                            <th className="py-2 px-2.5">Day / Night</th>
                            <th className="py-2 px-2.5">Destination</th>
                            {itinerary.enabledHotelTiers?.star3 !== false && (
                              <th className={`py-2 px-2.5 ${itinerary.selectedHotelTier === '3_star' ? 'bg-amber-500/20 text-amber-200' : ''}`}>
                                3-Star (Comfort)
                              </th>
                            )}
                            {itinerary.enabledHotelTiers?.star4 !== false && (
                              <th className={`py-2 px-2.5 ${itinerary.selectedHotelTier === '4_star' ? 'bg-blue-500/20 text-blue-200' : ''}`}>
                                4-Star (Deluxe)
                              </th>
                            )}
                            {itinerary.enabledHotelTiers?.star5 !== false && (
                              <th className={`py-2 px-2.5 ${itinerary.selectedHotelTier === '5_star' ? 'bg-purple-500/20 text-purple-200' : ''}`}>
                                5-Star (Luxury)
                              </th>
                            )}
                            <th className="py-2 px-2.5">Meal Plan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300 text-slate-800 text-[11px]">
                          {itinerary.days.filter((day) => !day.departureDetails?.enabled && !day.excludeHotel).map((day, rowIdx) => {
                            const isOddRow = rowIdx % 2 === 0;
                            const rowBg = isOddRow ? '#E5EAF2' : '#FFFFFF';
                            const isCategoryWise = itinerary.hotelConfigMode === 'category_wise';
                            const t3Options = day.categoryWiseHotels?.threeStar && day.categoryWiseHotels.threeStar.length > 0
                              ? day.categoryWiseHotels.threeStar
                              : (day.hotelTiers?.threeStar ? [day.hotelTiers.threeStar] : []);
                            const t4Options = day.categoryWiseHotels?.fourStar && day.categoryWiseHotels.fourStar.length > 0
                              ? day.categoryWiseHotels.fourStar
                              : (day.hotelTiers?.fourStar ? [day.hotelTiers.fourStar] : (day.hotel ? [day.hotel] : []));
                            const t5Options = day.categoryWiseHotels?.fiveStar && day.categoryWiseHotels.fiveStar.length > 0
                              ? day.categoryWiseHotels.fiveStar
                              : (day.hotelTiers?.fiveStar ? [day.hotelTiers.fiveStar] : []);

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
                                <td className="py-1.5 px-2.5 font-semibold text-slate-900 whitespace-nowrap bg-transparent">
                                  <div>Day {day.dayNumber}</div>
                                  {!itinerary.datesNotConfirmed && itinerary.startDate && (
                                    <div className="text-[10px] text-slate-500 font-normal">
                                      {formatDayDate(itinerary.startDate, day.dayNumber)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-1.5 px-2.5 whitespace-nowrap bg-transparent">{day.overnightLocation}</td>
                                
                                {itinerary.enabledHotelTiers?.star3 !== false && (
                                  <td className="py-1.5 px-2.5 bg-transparent">
                                    {t3Options.length > 0 ? (
                                      <div className="space-y-1 bg-transparent">
                                        {t3Options.map((opt, optIdx) => {
                                          const optLbl = itinerary.pricingTiers?.threeStar?.optionLabels?.[optIdx]?.trim() || `Opt ${optIdx + 1}`;
                                          return (
                                            <div key={optIdx} className={`bg-transparent ${optIdx > 0 ? "pt-1 border-t border-slate-300/75" : ""}`}>
                                              <div className="font-bold text-slate-900">
                                                {isCategoryWise && t3Options.length > 1 && (
                                                  <span className="text-[9px] font-black text-amber-800 uppercase mr-1">{optLbl}:</span>
                                                )}
                                                {opt.name || `3★ Partner Hotel (${day.overnightLocation})`}
                                              </div>
                                              <div className="text-[10px] text-slate-600">{opt.roomCategory || 'Standard / Deluxe'}</div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="bg-transparent">
                                        <div className="font-bold text-slate-900">{`3★ Partner Hotel (${day.overnightLocation})`}</div>
                                        <div className="text-[10px] text-slate-600">Standard Room</div>
                                      </div>
                                    )}
                                  </td>
                                )}

                                {itinerary.enabledHotelTiers?.star4 !== false && (
                                  <td className="py-1.5 px-2.5 bg-transparent">
                                    {t4Options.length > 0 ? (
                                      <div className="space-y-1 bg-transparent">
                                        {t4Options.map((opt, optIdx) => {
                                          const optLbl = itinerary.pricingTiers?.fourStar?.optionLabels?.[optIdx]?.trim() || `Opt ${optIdx + 1}`;
                                          return (
                                            <div key={optIdx} className={`bg-transparent ${optIdx > 0 ? "pt-1 border-t border-slate-300/75" : ""}`}>
                                              <div className="font-bold text-slate-900">
                                                {isCategoryWise && t4Options.length > 1 && (
                                                  <span className="text-[9px] font-black text-blue-800 uppercase mr-1">{optLbl}:</span>
                                                )}
                                                {opt.name || `4★ Deluxe Hotel (${day.overnightLocation})`}
                                              </div>
                                              <div className="text-[10px] text-slate-600">{opt.roomCategory || 'Deluxe Room'}</div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="bg-transparent">
                                        <div className="font-bold text-slate-900">{`4★ Deluxe Hotel (${day.overnightLocation})`}</div>
                                        <div className="text-[10px] text-slate-600">Deluxe Room</div>
                                      </div>
                                    )}
                                  </td>
                                )}

                                {itinerary.enabledHotelTiers?.star5 !== false && (
                                  <td className="py-1.5 px-2.5 bg-transparent">
                                    {t5Options.length > 0 ? (
                                      <div className="space-y-1 bg-transparent">
                                        {t5Options.map((opt, optIdx) => {
                                          const optLbl = itinerary.pricingTiers?.fiveStar?.optionLabels?.[optIdx]?.trim() || `Opt ${optIdx + 1}`;
                                          return (
                                            <div key={optIdx} className={`bg-transparent ${optIdx > 0 ? "pt-1 border-t border-slate-300/75" : ""}`}>
                                              <div className="font-bold text-slate-900">
                                                {isCategoryWise && t5Options.length > 1 && (
                                                  <span className="text-[9px] font-black text-purple-800 uppercase mr-1">{optLbl}:</span>
                                                )}
                                                {opt.name || `5★ Luxury Palace Hotel (${day.overnightLocation})`}
                                              </div>
                                              <div className="text-[10px] text-slate-600">{opt.roomCategory || 'Luxury Suite'}</div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="bg-transparent">
                                        <div className="font-bold text-slate-900">{`5★ Luxury Palace Hotel (${day.overnightLocation})`}</div>
                                        <div className="text-[10px] text-slate-600">Luxury Suite</div>
                                      </div>
                                    )}
                                  </td>
                                )}

                                <td className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap bg-transparent">
                                  {day.hotelTiers?.fourStar?.mealPlan || day.hotel?.mealPlan || 'Breakfast (CP)'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    /* Standard / Single-Tier Accommodations Table */
                    <div className="rounded-lg border border-slate-200 w-full overflow-x-hidden print:overflow-visible">
                      <table className="w-full text-left text-xs hotel-accommodations-table">
                        <thead className="bg-[#151521] text-amber-300 font-semibold text-[11px]">
                          <tr>
                            <th className="py-2 px-3">Day / Night</th>
                            <th className="py-2 px-3">Destination</th>
                            <th className="py-2 px-3">Hotel Property</th>
                            <th className="py-2 px-3">Room Category</th>
                            <th className="py-2 px-3">Meal Plan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300 text-slate-800 text-[11px]">
                          {itinerary.days.filter((day) => !day.departureDetails?.enabled && !day.excludeHotel).map((day, rowIdx) => {
                            const isOddRow = rowIdx % 2 === 0;
                            const rowBg = isOddRow ? '#E5EAF2' : '#FFFFFF';
                            const activeTierKey = itinerary.selectedHotelTier === '3_star' ? 'threeStar' : itinerary.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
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
                                    <div className="text-[10px] text-slate-500 font-normal">
                                      {formatDayDate(itinerary.startDate, day.dayNumber)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-1.5 px-3 bg-transparent">{day.overnightLocation}</td>
                                <td className="py-1.5 px-3 font-bold text-slate-900 bg-transparent">
                                  {displayedHotel?.name || `Partner Hotel (${day.overnightLocation})`}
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
                  )}
                </div>
              )}

              {/* Commercial Price & Payment Plan (If Enabled) */}
              {itinerary.showCostInItinerary && (() => {
                const enabledTiers = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
                const isCategoryWise = itinerary.hotelConfigMode === 'category_wise';
                const currSym = itinerary.currencySymbol || '₹';

                const tierCards: Array<{
                  tierKey: 'threeStar' | 'fourStar' | 'fiveStar';
                  starTier: HotelStarTier;
                  label: string;
                  enabled: boolean;
                  fallbackCost: number;
                  activeWrapClass: string;
                  hoverBorderClass: string;
                  titleTextClass: string;
                  starIconClass: string;
                  activeBadgeClass: string;
                  optionHighlightClass: string;
                }> = [
                  {
                    tierKey: 'threeStar',
                    starTier: '3_star',
                    label: '3★ Comfort',
                    enabled: enabledTiers.star3 !== false,
                    fallbackCost: Math.round(itinerary.totalCost * 0.85),
                    activeWrapClass: 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-400/50 shadow-sm',
                    hoverBorderClass: 'hover:border-amber-300',
                    titleTextClass: 'text-amber-900',
                    starIconClass: 'text-amber-500 fill-amber-500',
                    activeBadgeClass: 'bg-amber-500 text-slate-950',
                    optionHighlightClass: 'bg-amber-100/80 border-amber-400 text-amber-950',
                  },
                  {
                    tierKey: 'fourStar',
                    starTier: '4_star',
                    label: '4★ Deluxe',
                    enabled: enabledTiers.star4 !== false,
                    fallbackCost: itinerary.totalCost,
                    activeWrapClass: 'bg-blue-50/80 border-blue-400 ring-2 ring-blue-400/50 shadow-sm',
                    hoverBorderClass: 'hover:border-blue-300',
                    titleTextClass: 'text-blue-900',
                    starIconClass: 'text-blue-500 fill-blue-500',
                    activeBadgeClass: 'bg-blue-600 text-white',
                    optionHighlightClass: 'bg-blue-100/80 border-blue-400 text-blue-950',
                  },
                  {
                    tierKey: 'fiveStar',
                    starTier: '5_star',
                    label: '5★ Luxury',
                    enabled: enabledTiers.star5 !== false,
                    fallbackCost: Math.round(itinerary.totalCost * 1.3),
                    activeWrapClass: 'bg-purple-50/80 border-purple-400 ring-2 ring-purple-400/50 shadow-sm',
                    hoverBorderClass: 'hover:border-purple-300',
                    titleTextClass: 'text-purple-900',
                    starIconClass: 'text-purple-500 fill-purple-500',
                    activeBadgeClass: 'bg-purple-600 text-white',
                    optionHighlightClass: 'bg-purple-100/80 border-purple-400 text-purple-950',
                  },
                ];

                const enabledTierCards = tierCards.filter(c => c.enabled);
                const hasMultiCategoryOptions = Boolean(
                  itinerary.hotelTiersEnabled &&
                  isCategoryWise &&
                  enabledTierCards.some(c => getPreviewTierSlots(c.tierKey).count > 1)
                );

                const optionCards = hasMultiCategoryOptions
                  ? enabledTierCards.flatMap(card => {
                      const tierPricing = itinerary.pricingTiers?.[card.tierKey];
                      const tCost = tierPricing?.totalCost || card.fallbackCost;
                      const trans = tierPricing?.transportCost ?? itinerary.transportRate ?? Math.round(tCost * 0.4);
                      const slotInfo = getPreviewTierSlots(card.tierKey);
                      const activeOptIdx = tierPricing?.activeOptionIndex ?? 0;
                      const isTierSelected = itinerary.selectedHotelTier === card.starTier;

                      return slotInfo.labels.map((optLbl, optIdx) => {
                        const optPrice = tierPricing?.optionPrices?.[`opt-${optIdx}`] ?? (optIdx === 0 ? tCost : 0);
                        const advanceVal = Number(itinerary.advancePaid || 0);
                        const balanceVal = Math.max(0, optPrice - advanceVal);
                        const accomVal = Math.max(0, optPrice - trans - (itinerary.flightRate || 0));
                        const isOptSelected = isTierSelected && activeOptIdx === optIdx;

                        return {
                          key: `${card.tierKey}-opt-${optIdx}`,
                          card,
                          optIdx,
                          optLbl,
                          optPrice,
                          advanceVal,
                          balanceVal,
                          trans,
                          accomVal,
                          isOptSelected,
                        };
                      });
                    })
                  : [];

                const enabledCount = enabledTierCards.length;
                const gridClass = enabledCount === 1 ? 'grid-cols-1' : enabledCount === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3';
                const optionGridClass = optionCards.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2';

                return (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                        Commercial Tour Valuation & Terms
                      </span>
                      <span className="font-black text-slate-950 text-base">
                        {currSym}{itinerary.totalCost.toLocaleString('en-IN')} Total Net
                      </span>
                    </div>

                    {/* Multi-Tiered OR Individual Category Option Summary Cards */}
                    {itinerary.hotelTiersEnabled && (
                      hasMultiCategoryOptions ? (
                        <div className={`grid ${optionGridClass} gap-2.5 pt-1`}>
                          {optionCards.map(item => (
                            <div
                              key={item.key}
                              onClick={() => handleSwitchCategoryOption(item.card.starTier, item.optIdx, item.optPrice)}
                              style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                              className={`cursor-pointer break-inside-avoid min-w-0 w-full box-border p-3 rounded-xl border transition space-y-2.5 ${
                                item.isOptSelected
                                  ? item.card.activeWrapClass
                                  : `bg-white border-slate-200 ${item.card.hoverBorderClass}`
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <Star className={`w-3.5 h-3.5 shrink-0 ${item.card.starIconClass}`} />
                                  <span className={`font-black text-[11px] leading-snug break-words ${item.card.titleTextClass}`}>
                                    {item.card.label} — OPT {item.optIdx + 1}: {item.optLbl}
                                  </span>
                                </div>
                                <span
                                  className={`shrink-0 text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wide ${
                                    item.isOptSelected ? item.card.activeBadgeClass : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {item.isOptSelected ? 'Selected' : 'Select'}
                                </span>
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

                              {itinerary.itemizedPriceSplit && (
                                <div className="text-[9.5px] text-slate-500 border-t border-slate-200/80 pt-1.5 flex flex-wrap items-center justify-between gap-2">
                                  <span>Transport: {currSym}{item.trans.toLocaleString('en-IN')}</span>
                                  <span>Hotels: {currSym}{item.accomVal.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className={`grid ${gridClass} gap-2.5 pt-1`}>
                          {enabledTierCards.map(card => {
                            const tierPricing = itinerary.pricingTiers?.[card.tierKey];
                            const tCost = tierPricing?.totalCost || card.fallbackCost;
                            const trans = tierPricing?.transportCost ?? itinerary.transportRate ?? Math.round(tCost * 0.4);
                            const accom = tierPricing?.accommodationCost ?? Math.max(0, tCost - trans);
                            const isSelected = itinerary.selectedHotelTier === card.starTier;

                            return (
                              <div
                                key={card.tierKey}
                                onClick={() => handleSwitchTier(card.starTier)}
                                className={`cursor-pointer break-inside-avoid p-2.5 rounded-xl border transition ${
                                  isSelected ? card.activeWrapClass : `bg-white border-slate-200 ${card.hoverBorderClass}`
                                }`}
                              >
                                <div className="flex items-center justify-between mb-1.5 gap-1">
                                  <span className={`font-black text-[11px] ${card.titleTextClass} flex items-center gap-1`}>
                                    <Star className={`w-3 h-3 ${card.starIconClass}`} />
                                    {card.label}
                                  </span>
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSwitchTier(card.starTier);
                                    }}
                                    className={`cursor-pointer text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                      isSelected ? card.activeBadgeClass : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {isSelected ? 'Selected' : 'Select'}
                                  </span>
                                </div>

                                <div className="text-sm font-black text-slate-900">
                                  {currSym}{tCost.toLocaleString('en-IN')}
                                </div>

                                {itinerary.itemizedPriceSplit && (
                                  <div className="text-[9px] text-slate-500 mt-1.5 border-t border-slate-100 pt-1 space-y-0.5">
                                    <div>Transport: {currSym}{trans.toLocaleString('en-IN')}</div>
                                    <div>Hotels: {currSym}{accom.toLocaleString('en-IN')}</div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )
                    )}

                    {/* Itemized Line-by-Line Rate Split */}
                    {itinerary.itemizedPriceSplit && (() => {
                      const comps = {
                        hotel: itinerary.lumpSumComponents?.hotel !== false,
                        car: itinerary.lumpSumComponents?.car !== false,
                        flight: itinerary.lumpSumComponents?.flight ?? Boolean(itinerary.flightRate && itinerary.flightRate > 0),
                      };

                      return (
                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5 text-[11px] break-inside-avoid">
                          <span className="font-bold text-slate-800 uppercase tracking-wider text-[10px] block">
                            Itemized Pricing Component Breakdown
                          </span>
                          {comps.car && (
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-600 flex items-center gap-1.5">
                                <Car className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span><strong>Transport & Logistics Rate:</strong> Private Chauffeur, Fuel, Tolls, Intercity Transfers & Sightseeing</span>
                              </span>
                              <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                                {currSym}{(itinerary.transportRate || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          {comps.hotel && (
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-600 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span><strong>Accommodation Rate:</strong> Hotel Stays & Confirmed Meal Plan</span>
                              </span>
                              <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                                {currSym}{(itinerary.accommodationRate || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          {comps.flight && (itinerary.flightRate !== undefined && itinerary.flightRate > 0) && (
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-600 flex items-center gap-1.5">
                                <Plane className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                <span><strong>Flight & Airfare Rate:</strong> Confirmed Air Tickets & Airline Logistics</span>
                              </span>
                              <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                                {currSym}{(itinerary.flightRate || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1 font-semibold text-slate-900">
                            <span>Total Package Commercial Value:</span>
                            <span className="font-black text-slate-950">
                              {currSym}{itinerary.totalCost.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Shared Financial Ledger (Hidden when multi-option cards already show per-option totals) */}
                    {!hasMultiCategoryOptions && (
                      <div className="grid grid-cols-3 gap-2 text-[11px] break-inside-avoid">
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <span className="text-slate-400 block text-[10px]">Total Package</span>
                          <span className="font-bold text-slate-900">
                            {currSym}{itinerary.totalCost.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <span className="text-slate-400 block text-[10px]">Advance Deposit</span>
                          <span className="font-bold text-emerald-700">
                            {currSym}{itinerary.advancePaid.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-amber-200 bg-amber-50/40">
                          <span className="text-amber-800 block text-[10px] font-semibold">Balance Due</span>
                          <span className="font-bold text-amber-950">
                            {currSym}{itinerary.pendingAmount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Inclusions & Exclusions Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider">
                    Tour Inclusions
                  </span>
                  {isInlineEditMode ? (
                    <textarea
                      rows={Math.max(4, (itinerary.inclusions?.length || 0) + 1)}
                      value={Array.isArray(itinerary.inclusions) ? itinerary.inclusions.join('\n') : (itinerary.inclusions || '')}
                      onChange={(e) => updateField('inclusions', e.target.value.split('\n'))}
                      placeholder="One inclusion per line..."
                      className="w-full text-[11px] p-2 bg-white border border-amber-300 rounded leading-relaxed text-slate-800 focus:outline-none"
                    />
                  ) : (
                    <ul className="space-y-1 text-slate-700 text-[11px]">
                      {(() => {
                        const items = Array.isArray(itinerary.inclusions)
                          ? itinerary.inclusions
                          : (typeof itinerary.inclusions === 'string' ? (itinerary.inclusions as string).split('\n') : []);
                        const filtered = items.map(s => String(s || '').trim()).filter(Boolean);
                        if (filtered.length === 0) {
                          return <li className="text-slate-400 italic">No specific inclusions listed</li>;
                        }
                        return filtered.map((inc, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-600 font-bold">✓</span>
                            <span>{inc}</span>
                          </li>
                        ));
                      })()}
                    </ul>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <span className="font-bold text-slate-900 block text-[11px] uppercase tracking-wider">
                    Tour Exclusions
                  </span>
                  {isInlineEditMode ? (
                    <textarea
                      rows={Math.max(4, (itinerary.exclusions?.length || 0) + 1)}
                      value={Array.isArray(itinerary.exclusions) ? itinerary.exclusions.join('\n') : (itinerary.exclusions || '')}
                      onChange={(e) => updateField('exclusions', e.target.value.split('\n'))}
                      placeholder="One exclusion per line..."
                      className="w-full text-[11px] p-2 bg-white border border-amber-300 rounded leading-relaxed text-slate-800 focus:outline-none"
                    />
                  ) : (
                    <ul className="space-y-1 text-slate-700 text-[11px]">
                      {(() => {
                        const items = Array.isArray(itinerary.exclusions)
                          ? itinerary.exclusions
                          : (typeof itinerary.exclusions === 'string' ? (itinerary.exclusions as string).split('\n') : []);
                        const filtered = items.map(s => String(s || '').trim()).filter(Boolean);
                        if (filtered.length === 0) {
                          return <li className="text-slate-400 italic">No specific exclusions listed</li>;
                        }
                        return filtered.map((exc, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-rose-500 font-bold">✕</span>
                            <span>{exc}</span>
                          </li>
                        ));
                      })()}
                    </ul>
                  )}
                </div>
              </div>

              {/* Special Notes & Destination Reminders */}
              {itinerary.specialNotes && (() => {
                const lines = itinerary.specialNotes.includes('\n')
                  ? itinerary.specialNotes.split('\n')
                  : itinerary.specialNotes.split(/(?<=[.!?])\s+/);
                const points = lines
                  .map(line => line.trim().replace(/^[-•*]\s*/, ''))
                  .filter(line => line.length > 0);

                return (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-300 text-xs text-amber-950 space-y-2">
                    <span className="font-bold block text-[11px] uppercase tracking-wider text-amber-950">
                      Important Travel Guidelines & Notes:
                    </span>
                    <ul className="space-y-1 text-[11px] text-slate-700 leading-relaxed">
                      {points.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 flex-shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {/* Company Signoff & Verification */}
              <div className="p-3 rounded-xl bg-[#151521] text-white text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold text-amber-300">{(settings?.companyName || "Lobo's Travel Wizard")} Operations Desk</div>
                  <div className="text-[10px] text-slate-300">{settings?.address || ''}</div>
                </div>
                <div className="text-right text-[10px] text-slate-300">
                  <div>Chauffeur Helplines: {(settings?.phones || []).join(' | ')}</div>
                  <div>Email: {settings?.email || ''} · {settings?.website || ''}</div>
                </div>
              </div>

            </div>
          </div>
        </div>

          {/* Global Repeating Fixed Print Footer across all printed pages */}
          <div className="print-fixed-footer hidden print:flex">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#151521]">{settings?.companyName || "Lobo's Travel Wizard"}</span>
              <span>·</span>
              <span>{settings?.phones?.[0] || '+91 9811240072'}</span>
              <span>·</span>
              <span>{settings?.website || 'lobostravelwizard.com'}</span>
            </div>
            <div className="font-mono font-semibold">Ref: {itinerary.referenceNumber}</div>
            <div>Custom Tailored Travel Proposal</div>
          </div>

        </div>
      </div>

    </div>
  );
}

export default React.memo(ItineraryPreview);
