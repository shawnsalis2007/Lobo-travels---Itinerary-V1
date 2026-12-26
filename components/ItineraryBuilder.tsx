'use client';

import React, { useState } from 'react';
import { 
  Plus, 
  Trash2, 
  Copy, 
  ChevronUp, 
  ChevronDown, 
  Sparkles, 
  Calendar, 
  Users, 
  Car, 
  Bus,
  MapPin, 
  Building2, 
  Utensils, 
  ArrowRight, 
  ArrowRightLeft, 
  Check, 
  AlertCircle, 
  Save, 
  Eye, 
  X,
  IndianRupee,
  Compass,
  Clock,
  Info,
  Plane,
  Train,
  Edit2,
  Edit3,
  RefreshCw,
  CheckCircle2,
  Phone,
  Mail,
  Image as ImageIcon,
  Upload,
  Search,
  Filter,
  SlidersHorizontal,
  Star,
  Layers,
  Ship,
  Sailboat,
  TrainTrack,
  PlaneTakeoff,
  Calculator
} from 'lucide-react';
import { 
  Itinerary, 
  ItineraryDay, 
  Destination, 
  Attraction, 
  Hotel, 
  VehicleOption, 
  AppSettings,
  ChildInfo,
  CitySightseeing,
  DayArrivalDetails,
  DayDepartureDetails,
  InterCityTransitType,
  InterCityFlightDetails,
  InterCityTrainDetails,
  InterCityBusDetails,
  InterCityCruiseDetails,
  InterCityFerryDetails,
  InterCityToyTrainDetails,
  InterCitySeaplaneDetails,
  BookedFlightInfo,
  ConnectingFlightLeg,
  HotelStarTier,
  HotelConfigMode,
  EnabledHotelTiers,
  CategoryWiseHotelOptions,
  DayHotelTiers,
  TierPricingData,
  PricingTiers,
  DayHotelSelection,
  LumpSumPricingComponents
} from '@/types';
import { PRESET_ROUTES } from '@/lib/mock-data';
import { INTERCITY_ROUTES } from '@/lib/catalog-data';
import { 
  saveAttraction as persistAttraction, 
  saveDestination as persistDestination,
  saveAttractionAsync,
  saveDestinationAsync,
  syncFromCloudDatabase 
} from '@/lib/storage';
import { SafeImage } from './SafeImage';
import LoadingIndicator from './LoadingIndicator';
import { formatDayDate, getDayDateISO, CURRENCY_OPTIONS } from '@/lib/utils';
import { 
  generateAutoDayDescription, 
  ensureOvernightStayText, 
  getRouteSubtitle, 
  getDayMainHeading,
  syncArrivalDescription,
  syncDepartureDescription,
  formatArrivalLogisticsNarrative,
  formatDepartureLogisticsNarrative,
  syncShoppingAndLeisureDescription
} from '@/lib/narrative-generator';

export { 
  generateAutoDayDescription, 
  ensureOvernightStayText, 
  getRouteSubtitle, 
  getDayMainHeading,
  syncArrivalDescription,
  syncDepartureDescription,
  formatArrivalLogisticsNarrative,
  formatDepartureLogisticsNarrative
};

export const COVER_IMAGE_PRESETS = [
  { name: 'Taj Mahal (Agra)', image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80' },
  { name: 'India Gate (Delhi)', image: 'https://images.unsplash.com/photo-1592635196078-9fdc757f27f4?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Hawa Mahal (Jaipur)', image: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Amber Fort (Amer)', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg/1280px-20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail' },
  { name: 'Kerala Backwaters', image: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Varanasi Ghats', image: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Dal Lake (Kashmir)', image: 'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Golden Temple (Amritsar)', image: 'https://images.unsplash.com/photo-1605649487212-47bdab064df8?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Goa Coastal Beach', image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Ladakh Snow Peaks', image: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80' }
];

interface ItineraryBuilderProps {
  initialItinerary: Itinerary | null;
  destinations: Destination[];
  attractions: Attraction[];
  hotels: Hotel[];
  vehicles: VehicleOption[];
  settings: AppSettings;
  onSaveDraft: (itinerary: Itinerary) => void;
  onGeneratePreview: (itinerary: Itinerary) => void;
  onCancel: () => void;
  onAddNewHotelQuick: (hotel: Partial<Hotel>) => Hotel;
}

// Helper calculations
function computeDuration(startDate?: string, endDate?: string, datesNotConfirmed?: boolean) {
  if (datesNotConfirmed) return { durationText: 'Travel Dates: To Be Confirmed', nights: 0, daysCount: 1 };
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      return { nights: diffDays, daysCount: diffDays + 1, durationText: `${diffDays} Nights / ${diffDays + 1} Days` };
    }
  }
  return { durationText: '4 Nights / 5 Days', nights: 4, daysCount: 5 };
}

function computePax(adults: number, children: number, childrenDetails: ChildInfo[]) {
  const ad = adults || 1;
  const ch = children || 0;
  const total = ad + ch;
  let summary = `${ad} Adult${ad > 1 ? 's' : ''}`;
  if (ch > 0) {
    const validAges = (childrenDetails || []).filter(c => c && c.age > 0).map(c => `Age ${c.age}`);
    const ages = validAges.length > 0 ? ` (${validAges.join(', ')})` : '';
    summary += ` + ${ch} Child${ch > 1 ? 'ren' : ''}${ages}`;
  }
  return { totalPax: total, paxSummary: summary };
}

function computePayment(totalCost: number, advancePaid: number) {
  const total = Number(totalCost) || 0;
  const advance = Number(advancePaid) || 0;
  const pending = Math.max(0, total - advance);
  let paymentStatus: any = 'Unpaid';
  if (advance >= total && total > 0) {
    paymentStatus = 'Paid';
  } else if (advance > 0 && advance < total) {
    paymentStatus = 'Partially Paid';
  }
  return { pendingAmount: pending, paymentStatus };
}

// generateAutoDayDescription is imported and re-exported above from '@/lib/narrative-generator'

function ItineraryBuilder({
  initialItinerary,
  destinations,
  attractions: initialAttractions,
  hotels,
  vehicles,
  settings,
  onSaveDraft,
  onGeneratePreview,
  onCancel,
  onAddNewHotelQuick
}: ItineraryBuilderProps) {
  // Active Builder Step Tab
  const [activeStep, setActiveStep] = useState<number>(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [aiLoadingDayId, setAiLoadingDayId] = useState<string | null>(null);
  const [quickHotelModalDayId, setQuickHotelModalDayId] = useState<string | null>(null);

  // Local attractions list to support immediate updates when user edits an attraction
  const [localAttractions, setLocalAttractions] = useState<Attraction[]>(initialAttractions);

  // Edit Attraction Modal state
  const [editingAttraction, setEditingAttraction] = useState<Attraction | null>(null);
  const [isEditAttractionOpen, setIsEditAttractionOpen] = useState(false);

  // Local destinations list to support immediate updates when user edits or adds a destination
  const [localDestinations, setLocalDestinations] = useState<Destination[]>(destinations);

  React.useEffect(() => {
    if (destinations && destinations.length > 0) {
      setLocalDestinations(destinations);
    }
  }, [destinations]);

  React.useEffect(() => {
    if (initialAttractions && initialAttractions.length > 0) {
      setLocalAttractions(initialAttractions);
    }
  }, [initialAttractions]);

  // Group destinations by country for clean hierarchical selection
  const destinationsByCountry = React.useMemo(() => {
    const map = new Map<string, Destination[]>();
    localDestinations.forEach(d => {
      const country = d.country || 'India';
      if (!map.has(country)) map.set(country, []);
      map.get(country)!.push(d);
    });
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'India') return -1;
      if (b === 'India') return 1;
      return a.localeCompare(b);
    });
  }, [localDestinations]);



  // Destination custom text mode tracking per dayIndex: boolean
  const [customDestMode, setCustomDestMode] = useState<Record<number, boolean>>({});
  // Overnight custom text mode tracking per dayIndex: boolean
  const [customOvernightMode, setCustomOvernightMode] = useState<Record<number, boolean>>({});
  // City custom text mode tracking per `${dayIndex}-${cityIndex}`: boolean
  const [customCityMode, setCustomCityMode] = useState<Record<string, boolean>>({});

  // Add / Edit Destination Modal state
  const [destModalState, setDestModalState] = useState<{
    isOpen: boolean;
    mode: 'add' | 'edit';
    destId?: string;
    name: string;
    state: string;
    shortDescription: string;
    heroImage: string;
    forDayIndex?: number;
    forCityIndex?: number;
  }>({
    isOpen: false,
    mode: 'add',
    name: '',
    state: 'Rajasthan',
    shortDescription: '',
    heroImage: ''
  });

  // Add Custom Attraction Modal state
  const [addAttractionModalState, setAddAttractionModalState] = useState<{
    isOpen: boolean;
    forDayIndex: number;
    forCityIndex?: number;
    destinationName: string;
    name: string;
    duration: string;
    category: string;
    shortDescription: string;
    image: string;
    unesco: boolean;
  }>({
    isOpen: false,
    forDayIndex: 0,
    destinationName: '',
    name: '',
    duration: '1-2 Hours',
    category: 'Sightseeing & Landmark',
    shortDescription: '',
    image: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
    unesco: false
  });

  // Quick hotel creation state
  const [quickHotelData, setQuickHotelData] = useState({
    name: '',
    city: '',
    starCategory: 4,
    roomCategory: 'Deluxe Room',
    mealPlan: 'Breakfast Included (CP)',
    address: ''
  });

  // State initialization
  const [itinerary, setItinerary] = useState<Itinerary>(() => {
    if (initialItinerary) {
      const copy = JSON.parse(JSON.stringify(initialItinerary));
      if (copy.includeHotels === undefined) copy.includeHotels = true;
      if (copy.hotelTiersEnabled === undefined) copy.hotelTiersEnabled = false;
      if (copy.hotelConfigMode === undefined) copy.hotelConfigMode = 'multi_tier';
      if (!copy.enabledHotelTiers) copy.enabledHotelTiers = { star3: true, star4: true, star5: true };
      if (!copy.selectedHotelTier) copy.selectedHotelTier = '4_star';
      if (!copy.pricingTiers) {
        const baseCost = copy.totalCost || 0;
        const baseTransport = copy.transportRate || Math.round(baseCost * 0.4);
        copy.pricingTiers = {
          threeStar: { totalCost: Math.round(baseCost * 0.85), transportCost: baseTransport, accommodationCost: Math.max(0, Math.round(baseCost * 0.85) - baseTransport) },
          fourStar: { totalCost: baseCost, transportCost: baseTransport, accommodationCost: Math.max(0, baseCost - baseTransport) },
          fiveStar: { totalCost: Math.round(baseCost * 1.3), transportCost: baseTransport, accommodationCost: Math.max(0, Math.round(baseCost * 1.3) - baseTransport) },
        };
      }
      if (copy.itemizedPriceSplit === undefined) copy.itemizedPriceSplit = false;
      if (copy.transportRate === undefined) copy.transportRate = Math.round((copy.totalCost || 0) * 0.4);
      if (copy.accommodationRate === undefined) copy.accommodationRate = Math.max(0, (copy.totalCost || 0) - (copy.transportRate || 0));
      if (copy.flightRate === undefined) copy.flightRate = 0;
      if (!copy.lumpSumComponents) {
        copy.lumpSumComponents = {
          hotel: copy.includeHotels !== false,
          car: true,
          flight: Boolean(copy.flightRate && copy.flightRate > 0)
        };
      }
      return copy;
    }

    const defaultInclusions = settings?.defaultInclusions || [];
    const defaultExclusions = settings?.defaultExclusions || [];

    const defaultDay: ItineraryDay = {
      id: 'day-' + Date.now(),
      dayNumber: 1,
      title: 'Arrival in Delhi',
      destination: 'Delhi',
      attractionIds: [],
      attractionNames: [],
      description: '• Welcome to Delhi! Upon arrival at Delhi Airport, meet and greet with private chauffeur.\n• Transfer directly to your pre-booked hotel for check-in and leisure time to freshen up before commencing sightseeing.\n• The remainder of the day is at leisure to unwind at the hotel or explore the local surroundings at your own pace.\n• Overnight stay in Delhi.',
      isOvernightSameLocation: true,
      overnightLocation: 'Delhi',
      arrivalDetails: {
        enabled: true,
        point: 'Airport',
        flightOrTrainNumber: '',
        arrivalTime: '09:30 AM',
        includeHotelCheckIn: true,
        checkInTiming: 'before_sightseeing'
      },
      meals: {
        breakfast: false,
        lunch: false,
        dinner: false,
        note: ''
      },
      hotel: {
        name: 'The Lalit New Delhi',
        city: 'Delhi',
        roomCategory: 'Deluxe Room',
        mealPlan: 'Breakfast Included (CP)',
        starCategory: 5
      },
      images: []
    };

    return {
      id: 'itn-' + Date.now().toString(36),
      referenceNumber: `${settings?.referencePrefix || 'LT-2026-'}0251`,
      tourName: 'Golden Triangle Tour – Delhi, Agra & Jaipur',
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      datesNotConfirmed: false,
      startDate: '2026-10-20',
      endDate: '2026-10-24',
      durationText: '4 Nights / 5 Days',
      nights: 4,
      daysCount: 5,
      adults: 2,
      children: 0,
      childrenDetails: [],
      totalPax: 2,
      paxSummary: '2 Adults',
      vehicleBrand: 'Kia',
      vehicleModel: 'Carens',
      vehicleCategory: 'MUV',
      vehicleDisplay: 'Kia Carens – Private Air-Conditioned Vehicle',
      includeHotels: true,
      hotelTiersEnabled: false,
      hotelConfigMode: 'multi_tier',
      enabledHotelTiers: { star3: true, star4: true, star5: true },
      selectedHotelTier: '4_star',
      pricingTiers: {
        threeStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fourStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fiveStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
      },
      itemizedPriceSplit: false,
      transportRate: 0,
      accommodationRate: 0,
      flightRate: 0,
      lumpSumComponents: {
        hotel: true,
        car: true,
        flight: false
      },
      days: [defaultDay],
      showCostInItinerary: true,
      costDisplayType: 'total_only',
      currency: 'INR',
      currencySymbol: '₹',
      totalCost: 0,
      costBreakdown: {
        vehicle: 0,
        accommodation: 0,
        sightseeing: 0,
        guide: 0,
        transfers: 0,
        taxes: 0
      },
      advancePaid: 0,
      pendingAmount: 0,
      paymentStatus: 'Unpaid',
      inclusions: defaultInclusions,
      exclusions: defaultExclusions,
      specialNotes: 'Early check-in is subject to hotel availability. Valid government-issued photo ID is mandatory for all guests during check-in.',
      coverImage: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80',
      status: 'Draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  });

  // Active inbound & outbound transport types for React state dependency
  const day1Arrival = itinerary.days[0]?.arrivalDetails;
  const lastDayDeparture = itinerary.days[itinerary.days.length - 1]?.departureDetails;

  const inboundTransportType: 'flight' | 'train' | 'bus' =
    day1Arrival?.transitType ||
    (day1Arrival?.point === 'Railway Station' ? 'train' : day1Arrival?.point === 'Bus Terminal' ? 'bus' : 'flight');

  const outboundTransportType: 'flight' | 'train' | 'bus' =
    lastDayDeparture?.transitType ||
    (lastDayDeparture?.point === 'Railway Station' ? 'train' : lastDayDeparture?.point === 'Bus Terminal' ? 'bus' : 'flight');

  const inboundPoint = day1Arrival?.point || 'Airport';
  const outboundPoint = lastDayDeparture?.point || 'Airport';

  const prevInboundTransportRef = React.useRef<string>(`${inboundTransportType}:${inboundPoint}:${day1Arrival?.enabled ?? true}`);
  const prevOutboundTransportRef = React.useRef<string>(`${outboundTransportType}:${outboundPoint}:${lastDayDeparture?.enabled ?? false}`);

  // React State Dependency: explicitly listens to inboundTransportType and outboundTransportType
  // When inboundTransportType or outboundTransportType changes, forces a state recalculation so text dynamically replaces references to Flight/Airport, Train/Station, or Bus/Terminal immediately
  React.useEffect(() => {
    const currentInboundKey = `${inboundTransportType}:${inboundPoint}:${day1Arrival?.enabled ?? true}`;
    const currentOutboundKey = `${outboundTransportType}:${outboundPoint}:${lastDayDeparture?.enabled ?? false}`;

    const inboundChanged = prevInboundTransportRef.current !== currentInboundKey;
    const outboundChanged = prevOutboundTransportRef.current !== currentOutboundKey;

    prevInboundTransportRef.current = currentInboundKey;
    prevOutboundTransportRef.current = currentOutboundKey;

    if (!inboundChanged && !outboundChanged) return;

    setItinerary(prev => {
      if (!prev.days || prev.days.length === 0) return prev;
      let hasChanges = false;
      const updatedDays = [...prev.days];

      if (inboundChanged && updatedDays[0] && (updatedDays[0].arrivalDetails?.enabled ?? true)) {
        const targetDay = { ...updatedDays[0] };
        const currentArr = targetDay.arrivalDetails || {
          enabled: true,
          transitType: inboundTransportType,
          point: inboundPoint
        };
        const updatedArr: DayArrivalDetails = {
          ...currentArr,
          transitType: inboundTransportType,
          point: inboundPoint
        };

        // Clear stale pickup locations across transport modes
        if (updatedArr.pickupLocation) {
          if (inboundTransportType === 'train' && /airport|terminal|bus/i.test(updatedArr.pickupLocation)) updatedArr.pickupLocation = '';
          else if (inboundTransportType === 'bus' && /airport|station|railway/i.test(updatedArr.pickupLocation)) updatedArr.pickupLocation = '';
          else if (inboundTransportType === 'flight' && /station|railway|terminal|bus/i.test(updatedArr.pickupLocation)) updatedArr.pickupLocation = '';
        }

        // Clean stale carrier numbers
        if (updatedArr.flightOrTrainNumber) {
          if (inboundTransportType === 'train' && /^(indigo|air\s*india|vistara|spicejet|akasa|zingbus|6e|ai|uk|sg|\b(6e|ai|uk|sg)[- ]?\d+)/i.test(updatedArr.flightOrTrainNumber)) {
            updatedArr.flightOrTrainNumber = '';
          } else if (inboundTransportType === 'bus' && /^(indigo|air\s*india|vistara|spicejet|akasa|12002|20171|6e|ai|uk|sg)/i.test(updatedArr.flightOrTrainNumber)) {
            updatedArr.flightOrTrainNumber = '';
          } else if (inboundTransportType === 'flight' && /^(zingbus|intrcity|12002|20171|dl-)/i.test(updatedArr.flightOrTrainNumber)) {
            updatedArr.flightOrTrainNumber = '';
          }
        }

        targetDay.arrivalDetails = updatedArr;
        const syncedDesc = syncArrivalDescription(targetDay.description || '', targetDay, 0, updatedDays.length, prev.includeHotels);
        targetDay.description = ensureOvernightStayText(syncedDesc, targetDay);
        updatedDays[0] = targetDay;
        hasChanges = true;
      }

      const lastIdx = updatedDays.length - 1;
      if (outboundChanged && updatedDays[lastIdx] && updatedDays[lastIdx].departureDetails?.enabled) {
        const targetDay = { ...updatedDays[lastIdx] };
        const currentDep = targetDay.departureDetails || {
          enabled: true,
          transitType: outboundTransportType,
          point: outboundPoint
        };
        const updatedDep: DayDepartureDetails = {
          ...currentDep,
          transitType: outboundTransportType,
          point: outboundPoint
        };

        // Clear stale drop-off locations across transport modes
        if (updatedDep.dropLocation) {
          if (outboundTransportType === 'train' && /airport|terminal|bus/i.test(updatedDep.dropLocation)) updatedDep.dropLocation = '';
          else if (outboundTransportType === 'bus' && /airport|station|railway/i.test(updatedDep.dropLocation)) updatedDep.dropLocation = '';
          else if (outboundTransportType === 'flight' && /station|railway|terminal|bus/i.test(updatedDep.dropLocation)) updatedDep.dropLocation = '';
        }

        // Clean stale carrier numbers
        if (updatedDep.flightOrTrainNumber) {
          if (outboundTransportType === 'train' && /^(indigo|air\s*india|vistara|spicejet|akasa|zingbus|6e|ai|uk|sg|\b(6e|ai|uk|sg)[- ]?\d+)/i.test(updatedDep.flightOrTrainNumber)) {
            updatedDep.flightOrTrainNumber = '';
          } else if (outboundTransportType === 'bus' && /^(indigo|air\s*india|vistara|spicejet|akasa|12002|20171|6e|ai|uk|sg)/i.test(updatedDep.flightOrTrainNumber)) {
            updatedDep.flightOrTrainNumber = '';
          } else if (outboundTransportType === 'flight' && /^(zingbus|intrcity|12002|20171|dl-)/i.test(updatedDep.flightOrTrainNumber)) {
            updatedDep.flightOrTrainNumber = '';
          }
        }

        targetDay.departureDetails = updatedDep;
        const syncedDesc = syncDepartureDescription(targetDay.description || '', targetDay, lastIdx, updatedDays.length, prev.includeHotels);
        targetDay.description = ensureOvernightStayText(syncedDesc, targetDay);
        updatedDays[lastIdx] = targetDay;
        hasChanges = true;
      }

      if (!hasChanges) return prev;
      return { ...prev, days: updatedDays };
    });
  }, [inboundTransportType, outboundTransportType, inboundPoint, outboundPoint, day1Arrival?.enabled, lastDayDeparture?.enabled]);

  // Extract authentic sight photos chosen in the itinerary days for 1-click cover photo selection
  const tourAttractionPhotos = React.useMemo(() => {
    const list: { id: string; name: string; destinationName: string; image: string }[] = [];
    const seenUrls = new Set<string>();

    itinerary.days.forEach(d => {
      const attIds = [...(d.attractionIds || [])];
      if (d.isMultiCity && d.cities) {
        d.cities.forEach(c => {
          if (c.attractionIds) attIds.push(...c.attractionIds);
        });
      }
      attIds.forEach(id => {
        const att = localAttractions.find(a => a.id === id || a.name.toLowerCase() === id.toLowerCase());
        if (att && att.image && !seenUrls.has(att.image)) {
          seenUrls.add(att.image);
          list.push({
            id: att.id,
            name: att.name,
            destinationName: att.destinationName || d.destination,
            image: att.image
          });
        }
      });
    });

    return list.slice(0, 10);
  }, [itinerary.days, localAttractions]);

  // Catalog Cover Photo Search & Filter State
  const [coverPhotoSearchQuery, setCoverPhotoSearchQuery] = useState('');
  const [coverPhotoDestFilter, setCoverPhotoDestFilter] = useState('ALL');
  const [coverPhotoTypeFilter, setCoverPhotoTypeFilter] = useState<'ALL' | 'monument' | 'destination'>('ALL');
  const [isCoverPhotoModalOpen, setIsCoverPhotoModalOpen] = useState(false);
  const [visibleCatalogLimit, setVisibleCatalogLimit] = useState(12);

  // Combine all pre-loaded attractions/monuments and destination hero/gallery images into a searchable catalog
  const allCatalogPhotos = React.useMemo(() => {
    const items: {
      id: string;
      name: string;
      subtitle: string;
      type: 'monument' | 'destination';
      image: string;
      destinationName: string;
      unesco?: boolean;
    }[] = [];
    const seenUrls = new Set<string>();

    // 1. All authentic attractions and monuments
    localAttractions.forEach(att => {
      if (att.image && !seenUrls.has(att.image)) {
        seenUrls.add(att.image);
        items.push({
          id: att.id,
          name: att.name,
          subtitle: `${att.destinationName} · ${att.category || 'Sightseeing'}`,
          type: 'monument',
          image: att.image,
          destinationName: att.destinationName,
          unesco: att.unesco
        });
      }
    });

    // 2. All destination hero and gallery images
    localDestinations.forEach(dest => {
      if (dest.heroImage && !seenUrls.has(dest.heroImage)) {
        seenUrls.add(dest.heroImage);
        items.push({
          id: `dest-${dest.id}`,
          name: `${dest.name} Highlights`,
          subtitle: `${dest.state} · Destination Panorama`,
          type: 'destination',
          image: dest.heroImage,
          destinationName: dest.name
        });
      }
      if (dest.gallery && Array.isArray(dest.gallery)) {
        dest.gallery.forEach((gImg, gIdx) => {
          if (gImg && !seenUrls.has(gImg)) {
            seenUrls.add(gImg);
            items.push({
              id: `dest-gal-${dest.id}-${gIdx}`,
              name: `${dest.name} Scenic View ${gIdx + 1}`,
              subtitle: `${dest.state} · Gallery`,
              type: 'destination',
              image: gImg,
              destinationName: dest.name
            });
          }
        });
      }
    });

    return items;
  }, [localAttractions, localDestinations]);

  // Unique destinations list for the search filter dropdown
  const uniqueDestNames = React.useMemo(() => {
    const set = new Set<string>();
    allCatalogPhotos.forEach(p => {
      if (p.destinationName) set.add(p.destinationName);
    });
    return Array.from(set).sort();
  }, [allCatalogPhotos]);

  // Filtered photos based on query, destination, and type
  const filteredCatalogPhotos = React.useMemo(() => {
    const q = coverPhotoSearchQuery.trim().toLowerCase();
    return allCatalogPhotos.filter(item => {
      if (coverPhotoDestFilter !== 'ALL' && item.destinationName.toLowerCase() !== coverPhotoDestFilter.toLowerCase()) {
        return false;
      }
      if (coverPhotoTypeFilter !== 'ALL' && item.type !== coverPhotoTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.destinationName.toLowerCase().includes(q)
      );
    });
  }, [allCatalogPhotos, coverPhotoSearchQuery, coverPhotoDestFilter, coverPhotoTypeFilter]);

  // Travel dates handlers
  const handleDatesNotConfirmedChange = (checked: boolean) => {
    const duration = computeDuration(itinerary.startDate, itinerary.endDate, checked);
    setItinerary(prev => ({
      ...prev,
      datesNotConfirmed: checked,
      ...duration,
      days: prev.days.map(d => ({
        ...d,
        date: (!checked && prev.startDate) ? getDayDateISO(prev.startDate, d.dayNumber) : undefined
      }))
    }));
  };

  const handleStartDateChange = (val: string) => {
    const duration = computeDuration(val, itinerary.endDate, itinerary.datesNotConfirmed);
    setItinerary(prev => ({
      ...prev,
      startDate: val,
      ...duration,
      days: prev.days.map(d => ({
        ...d,
        date: (!prev.datesNotConfirmed && val) ? getDayDateISO(val, d.dayNumber) : d.date
      }))
    }));
  };

  const handleEndDateChange = (val: string) => {
    const duration = computeDuration(itinerary.startDate, val, itinerary.datesNotConfirmed);
    setItinerary(prev => ({
      ...prev,
      endDate: val,
      ...duration
    }));
  };

  const handleAdultsChange = (val: number) => {
    const pax = computePax(val, itinerary.children, itinerary.childrenDetails);
    setItinerary(prev => ({
      ...prev,
      adults: val,
      ...pax
    }));
  };

  const handleTotalCostChange = (val: number) => {
    const payment = computePayment(val, itinerary.advancePaid);
    setItinerary(prev => {
      let updatedPricingTiers = prev.pricingTiers;
      if (prev.pricingTiers) {
        const activeKey = prev.selectedHotelTier === '3_star' ? 'threeStar' : prev.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
        const currentTier = prev.pricingTiers[activeKey] || { totalCost: val };
        const trans = currentTier.transportCost ?? prev.transportRate ?? Math.round(val * 0.4);
        updatedPricingTiers = {
          ...prev.pricingTiers,
          [activeKey]: {
            ...currentTier,
            totalCost: val,
            transportCost: trans,
            accommodationCost: Math.max(0, val - trans)
          }
        };
      }
      const comps = prev.lumpSumComponents || { hotel: true, car: true, flight: Boolean(prev.flightRate && prev.flightRate > 0) };
      const currentFlight = comps.flight ? (prev.flightRate || 0) : 0;
      const currentTrans = comps.car !== false ? (prev.transportRate || 0) : 0;
      const newAccom = comps.hotel !== false ? Math.max(0, val - currentTrans - currentFlight) : prev.accommodationRate;

      return {
        ...prev,
        totalCost: val,
        accommodationRate: newAccom,
        pricingTiers: updatedPricingTiers,
        ...payment
      };
    });
  };

  // Hotel Tiers & Flexible Package Configuration Handlers
  const handleToggleHotelTiers = (enabled: boolean) => {
    setItinerary(prev => {
      const updatedDays = prev.days.map((d) => {
        if (!enabled) return d;
        if (d.hotelTiers && (d.hotelTiers.threeStar || d.hotelTiers.fourStar || d.hotelTiers.fiveStar)) {
          return d;
        }
        const city = d.overnightLocation || d.destination;
        const cityHotels = hotels.filter(h => h.city.toLowerCase() === city.toLowerCase());
        const h3 = cityHotels.find(h => h.starCategory === 3) || hotels.find(h => h.starCategory === 3);
        const h4 = cityHotels.find(h => h.starCategory === 4) || hotels.find(h => h.starCategory === 4);
        const h5 = cityHotels.find(h => h.starCategory === 5) || hotels.find(h => h.starCategory === 5);
        const cur = d.hotel;

        const threeStarHotel: DayHotelSelection = {
          hotelId: h3?.id,
          name: h3?.name || (cur?.starCategory === 3 ? cur.name : `Comfort 3-Star Partner Hotel (${city})`),
          city,
          roomCategory: h3?.roomCategories?.[0] || (cur?.starCategory === 3 ? cur.roomCategory : 'Standard / Deluxe Room'),
          mealPlan: h3?.mealPlans?.[0] || (cur?.starCategory === 3 ? cur.mealPlan : 'Breakfast Included (CP)'),
          starCategory: 3
        };

        const fourStarHotel: DayHotelSelection = {
          hotelId: h4?.id || (cur?.starCategory === 4 ? cur.hotelId : undefined),
          name: h4?.name || cur?.name || `Deluxe 4-Star Premium Hotel (${city})`,
          city,
          roomCategory: h4?.roomCategories?.[0] || cur?.roomCategory || 'Deluxe Room',
          mealPlan: h4?.mealPlans?.[0] || cur?.mealPlan || 'Breakfast Included (CP)',
          starCategory: 4
        };

        const fiveStarHotel: DayHotelSelection = {
          hotelId: h5?.id || (cur?.starCategory === 5 ? cur.hotelId : undefined),
          name: h5?.name || (cur?.starCategory === 5 ? cur.name : `Luxury 5-Star Heritage / Palace Hotel (${city})`),
          city,
          roomCategory: h5?.roomCategories?.[0] || (cur?.starCategory === 5 ? cur.roomCategory : 'Luxury / Palace Suite'),
          mealPlan: h5?.mealPlans?.[0] || (cur?.starCategory === 5 ? cur.mealPlan : 'Breakfast Included (CP)'),
          starCategory: 5
        };

        return {
          ...d,
          hotelTiers: {
            threeStar: threeStarHotel,
            fourStar: fourStarHotel,
            fiveStar: fiveStarHotel
          },
          categoryWiseHotels: {
            threeStar: [threeStarHotel],
            fourStar: [fourStarHotel],
            fiveStar: [fiveStarHotel]
          }
        };
      });

      return {
        ...prev,
        hotelTiersEnabled: enabled,
        hotelConfigMode: prev.hotelConfigMode || 'multi_tier',
        enabledHotelTiers: prev.enabledHotelTiers || { star3: true, star4: true, star5: true },
        days: updatedDays
      };
    });
  };

  const handleToggleHotelCategory = (category: 'star3' | 'star4' | 'star5', enabled: boolean) => {
    setItinerary(prev => {
      const current = prev.enabledHotelTiers || { star3: true, star4: true, star5: true };
      const updated = { ...current, [category]: enabled };

      // Ensure at least one category remains enabled
      if (!updated.star3 && !updated.star4 && !updated.star5) {
        alert('At least one star category must remain active.');
        return prev;
      }

      // If the currently selected quote tier was disabled, pick an enabled one
      let newSelectedTier = prev.selectedHotelTier;
      if (category === 'star3' && !enabled && prev.selectedHotelTier === '3_star') {
        newSelectedTier = updated.star4 ? '4_star' : '5_star';
      } else if (category === 'star4' && !enabled && prev.selectedHotelTier === '4_star') {
        newSelectedTier = updated.star5 ? '5_star' : '3_star';
      } else if (category === 'star5' && !enabled && prev.selectedHotelTier === '5_star') {
        newSelectedTier = updated.star4 ? '4_star' : '3_star';
      }

      const activeKey = newSelectedTier === '3_star' ? 'threeStar' : newSelectedTier === '5_star' ? 'fiveStar' : 'fourStar';
      const tierPricing = prev.pricingTiers?.[activeKey];
      const newTotal = tierPricing?.totalCost || prev.totalCost;
      const newTransport = tierPricing?.transportCost ?? prev.transportRate;
      const newAccommodation = tierPricing?.accommodationCost ?? Math.max(0, newTotal - (newTransport || 0));
      const payment = computePayment(newTotal, prev.advancePaid);

      return {
        ...prev,
        enabledHotelTiers: updated,
        selectedHotelTier: newSelectedTier,
        totalCost: newTotal,
        transportRate: newTransport,
        accommodationRate: newAccommodation,
        ...payment
      };
    });
  };

  const handleSwitchHotelConfigMode = (mode: HotelConfigMode) => {
    setItinerary(prev => ({
      ...prev,
      hotelConfigMode: mode
    }));
  };

  const handleSelectHotelTier = (tier: HotelStarTier) => {
    setItinerary(prev => {
      const activeKey = tier === '3_star' ? 'threeStar' : tier === '5_star' ? 'fiveStar' : 'fourStar';
      const tierPricing = prev.pricingTiers?.[activeKey];
      const activeOptIdx = tierPricing?.activeOptionIndex ?? 0;
      const optionTotal = prev.hotelConfigMode === 'category_wise'
        ? tierPricing?.optionPrices?.[`opt-${activeOptIdx}`]
        : undefined;
      const newTotal = optionTotal ?? tierPricing?.totalCost ?? prev.totalCost;
      const newTransport = tierPricing?.transportCost ?? prev.transportRate;
      const newAccommodation = tierPricing?.accommodationCost ?? Math.max(0, newTotal - (newTransport || 0));
      const payment = computePayment(newTotal, prev.advancePaid);

      const updatedDays = prev.days.map(d => {
        const tierHotel = prev.hotelConfigMode === 'category_wise'
          ? (d.categoryWiseHotels?.[activeKey]?.[activeOptIdx] || d.categoryWiseHotels?.[activeKey]?.[0] || d.hotelTiers?.[activeKey])
          : d.hotelTiers?.[activeKey];
        if (tierHotel) {
          return { ...d, hotel: tierHotel };
        }
        return d;
      });

      return {
        ...prev,
        selectedHotelTier: tier,
        totalCost: newTotal,
        transportRate: newTransport,
        accommodationRate: newAccommodation,
        ...payment,
        days: updatedDays
      };
    });
  };

  const handleUpdateDayHotelTier = (
    dayIndex: number,
    tier: 'threeStar' | 'fourStar' | 'fiveStar',
    partialHotel: Partial<DayHotelSelection>
  ) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    const currentTiers: DayHotelTiers = targetDay.hotelTiers || {};
    const existingTierHotel: DayHotelSelection = currentTiers[tier] || {
      name: '',
      city: targetDay.overnightLocation,
      roomCategory: 'Deluxe Room',
      mealPlan: 'Breakfast Included (CP)',
      starCategory: tier === 'threeStar' ? 3 : tier === 'fourStar' ? 4 : 5
    };

    const updatedTierHotel: DayHotelSelection = { ...existingTierHotel, ...partialHotel };
    const updatedTiers: DayHotelTiers = { ...currentTiers, [tier]: updatedTierHotel };
    targetDay.hotelTiers = updatedTiers;

    // Synchronize option 0 in categoryWiseHotels
    const currentCatWise = targetDay.categoryWiseHotels || {};
    const currentOptions = currentCatWise[tier] && currentCatWise[tier]!.length > 0
      ? [...currentCatWise[tier]!]
      : [updatedTierHotel];
    currentOptions[0] = updatedTierHotel;
    targetDay.categoryWiseHotels = { ...currentCatWise, [tier]: currentOptions };

    const activeTierKey = itinerary.selectedHotelTier === '3_star' ? 'threeStar' : itinerary.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
    if (tier === activeTierKey) {
      targetDay.hotel = updatedTierHotel;
    }

    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  const handleAddCategoryWiseHotelOption = (
    dayIndex: number,
    tier: 'threeStar' | 'fourStar' | 'fiveStar'
  ) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentCatWise = targetDay.categoryWiseHotels || {};
      const currentTierOptions: DayHotelSelection[] = currentCatWise[tier] && currentCatWise[tier]!.length > 0
        ? [...currentCatWise[tier]!]
        : targetDay.hotelTiers?.[tier]
          ? [{ ...targetDay.hotelTiers[tier]! }]
          : [{
              name: '',
              city: targetDay.overnightLocation,
              roomCategory: 'Deluxe Room',
              mealPlan: 'Breakfast Included (CP)',
              starCategory: tier === 'threeStar' ? 3 : tier === 'fourStar' ? 4 : 5
            }];

      const city = targetDay.overnightLocation || targetDay.destination;
      const cityHotels = hotels.filter(h => h.city.toLowerCase() === city.toLowerCase());
      const star = tier === 'threeStar' ? 3 : tier === 'fourStar' ? 4 : 5;
      const match = cityHotels.filter(h => h.starCategory === star);
      const unusedHotel = match.find(h => !currentTierOptions.some(opt => opt.hotelId === h.id)) || match[0];

      const newOption: DayHotelSelection = {
        hotelId: unusedHotel?.id,
        name: unusedHotel?.name || `Alternative ${star}★ Option ${currentTierOptions.length + 1} (${city})`,
        city,
        roomCategory: unusedHotel?.roomCategories?.[0] || 'Deluxe Room',
        mealPlan: unusedHotel?.mealPlans?.[0] || 'Breakfast Included (CP)',
        starCategory: star
      };

      currentTierOptions.push(newOption);
      targetDay.categoryWiseHotels = {
        ...currentCatWise,
        [tier]: currentTierOptions
      };

      updatedDays[dayIndex] = targetDay;

      const currentPricingTiers = prev.pricingTiers || {};
      const existingTier: TierPricingData = { ...(currentPricingTiers[tier] || { totalCost: prev.totalCost || 0 }) };
      const existingLabels = existingTier.optionLabels || ['Option 1'];
      const syncedLabels = [...existingLabels];
      while (syncedLabels.length < currentTierOptions.length) {
        syncedLabels.push(`Option ${syncedLabels.length + 1}`);
      }
      existingTier.optionLabels = syncedLabels;

      return {
        ...prev,
        days: updatedDays,
        pricingTiers: {
          ...currentPricingTiers,
          [tier]: existingTier,
        },
      };
    });
  };

  const handleUpdateCategoryWiseHotelOption = (
    dayIndex: number,
    tier: 'threeStar' | 'fourStar' | 'fiveStar',
    optionIndex: number,
    partial: Partial<DayHotelSelection>
  ) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentCatWise = targetDay.categoryWiseHotels || {};
      const currentTierOptions: DayHotelSelection[] = currentCatWise[tier] && currentCatWise[tier]!.length > 0
        ? [...currentCatWise[tier]!]
        : targetDay.hotelTiers?.[tier]
          ? [{ ...targetDay.hotelTiers[tier]! }]
          : [{
              name: '',
              city: targetDay.overnightLocation,
              roomCategory: 'Deluxe Room',
              mealPlan: 'Breakfast Included (CP)',
              starCategory: tier === 'threeStar' ? 3 : tier === 'fourStar' ? 4 : 5
            }];

      if (currentTierOptions[optionIndex]) {
        currentTierOptions[optionIndex] = { ...currentTierOptions[optionIndex], ...partial };
      } else {
        currentTierOptions[optionIndex] = {
          name: '',
          city: targetDay.overnightLocation,
          roomCategory: 'Deluxe Room',
          mealPlan: 'Breakfast Included (CP)',
          starCategory: tier === 'threeStar' ? 3 : tier === 'fourStar' ? 4 : 5,
          ...partial
        };
      }

      targetDay.categoryWiseHotels = {
        ...currentCatWise,
        [tier]: currentTierOptions
      };

      if (optionIndex === 0) {
        targetDay.hotelTiers = {
          ...(targetDay.hotelTiers || {}),
          [tier]: currentTierOptions[0]
        };
        const activeTierKey = prev.selectedHotelTier === '3_star' ? 'threeStar' : prev.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
        if (tier === activeTierKey) {
          targetDay.hotel = currentTierOptions[0];
        }
      }

      updatedDays[dayIndex] = targetDay;
      return { ...prev, days: updatedDays };
    });
  };

  const handleRemoveCategoryWiseHotelOption = (
    dayIndex: number,
    tier: 'threeStar' | 'fourStar' | 'fiveStar',
    optionIndex: number
  ) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentCatWise = targetDay.categoryWiseHotels || {};
      const currentTierOptions = currentCatWise[tier] ? [...currentCatWise[tier]!] : [];
      if (currentTierOptions.length <= 1) return prev; // keep at least 1 option

      currentTierOptions.splice(optionIndex, 1);
      targetDay.categoryWiseHotels = {
        ...currentCatWise,
        [tier]: currentTierOptions
      };

      if (optionIndex === 0 && currentTierOptions.length > 0) {
        targetDay.hotelTiers = {
          ...(targetDay.hotelTiers || {}),
          [tier]: currentTierOptions[0]
        };
        const activeTierKey = prev.selectedHotelTier === '3_star' ? 'threeStar' : prev.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
        if (tier === activeTierKey) {
          targetDay.hotel = currentTierOptions[0];
        }
      }

      updatedDays[dayIndex] = targetDay;
      return { ...prev, days: updatedDays };
    });
  };

  const handleAutoFillDayHotelTiers = (dayIndex: number) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    const city = targetDay.overnightLocation || targetDay.destination;
    const cityHotels = hotels.filter(h => h.city.toLowerCase() === city.toLowerCase());

    const h3 = cityHotels.find(h => h.starCategory === 3) || hotels.find(h => h.starCategory === 3);
    const h4 = cityHotels.find(h => h.starCategory === 4) || hotels.find(h => h.starCategory === 4);
    const h5 = cityHotels.find(h => h.starCategory === 5) || hotels.find(h => h.starCategory === 5);

    const newTiers: DayHotelTiers = {
      threeStar: {
        hotelId: h3?.id,
        name: h3?.name || `Comfort 3-Star Partner Hotel (${city})`,
        city,
        roomCategory: h3?.roomCategories?.[0] || 'Standard / Deluxe Room',
        mealPlan: h3?.mealPlans?.[0] || 'Breakfast Included (CP)',
        starCategory: 3
      },
      fourStar: {
        hotelId: h4?.id,
        name: h4?.name || `Deluxe 4-Star Premium Hotel (${city})`,
        city,
        roomCategory: h4?.roomCategories?.[0] || 'Deluxe Room',
        mealPlan: h4?.mealPlans?.[0] || 'Breakfast Included (CP)',
        starCategory: 4
      },
      fiveStar: {
        hotelId: h5?.id,
        name: h5?.name || `Luxury 5-Star Heritage / Palace Hotel (${city})`,
        city,
        roomCategory: h5?.roomCategories?.[0] || 'Luxury / Palace Suite',
        mealPlan: h5?.mealPlans?.[0] || 'Breakfast Included (CP)',
        starCategory: 5
      }
    };

    targetDay.hotelTiers = newTiers;
    targetDay.categoryWiseHotels = {
      threeStar: [newTiers.threeStar!],
      fourStar: [newTiers.fourStar!],
      fiveStar: [newTiers.fiveStar!]
    };

    const activeTierKey = itinerary.selectedHotelTier === '3_star' ? 'threeStar' : itinerary.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
    targetDay.hotel = newTiers[activeTierKey];

    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  const handleTierPricingChange = (
    tierKey: 'threeStar' | 'fourStar' | 'fiveStar',
    field: 'totalCost' | 'transportCost' | 'accommodationCost',
    val: number
  ) => {
    setItinerary(prev => {
      const currentPricingTiers = prev.pricingTiers || {
        threeStar: { totalCost: 38000, transportCost: 18000, accommodationCost: 20000 },
        fourStar: { totalCost: 45000, transportCost: 18000, accommodationCost: 27000 },
        fiveStar: { totalCost: 58000, transportCost: 18000, accommodationCost: 40000 }
      };

      const tierData: TierPricingData = { ...(currentPricingTiers[tierKey] || { totalCost: 0, transportCost: 0, accommodationCost: 0 }) };

      if (field === 'totalCost') {
        tierData.totalCost = val;
        if (prev.itemizedPriceSplit && tierData.transportCost !== undefined) {
          tierData.accommodationCost = Math.max(0, val - tierData.transportCost);
        }
      } else if (field === 'transportCost') {
        tierData.transportCost = val;
        tierData.totalCost = val + (tierData.accommodationCost || 0);
      } else if (field === 'accommodationCost') {
        tierData.accommodationCost = val;
        tierData.totalCost = (tierData.transportCost || 0) + val;
      }

      const updatedPricingTiers = { ...currentPricingTiers, [tierKey]: tierData };
      const activeTierKey = prev.selectedHotelTier === '3_star' ? 'threeStar' : prev.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';

      if (tierKey === activeTierKey) {
        const payment = computePayment(tierData.totalCost, prev.advancePaid);
        return {
          ...prev,
          pricingTiers: updatedPricingTiers,
          totalCost: tierData.totalCost,
          transportRate: tierData.transportCost,
          accommodationRate: tierData.accommodationCost,
          ...payment
        };
      }

      return {
        ...prev,
        pricingTiers: updatedPricingTiers
      };
    });
  };

  const getTierOptionSlots = (state: Itinerary, tierKey: 'threeStar' | 'fourStar' | 'fiveStar') => {
    const savedLabels = state.pricingTiers?.[tierKey]?.optionLabels || [];
    const maxDayLen = state.days.reduce((max, d) => {
      if (d.departureDetails?.enabled || d.excludeHotel) return max;
      const len = d.categoryWiseHotels?.[tierKey]?.length || 0;
      return Math.max(max, len);
    }, 0);
    const count = Math.max(1, savedLabels.length, maxDayLen);
    const labels = Array.from({ length: count }, (_, i) => savedLabels[i]?.trim() || `Option ${i + 1}`);
    return { count, labels };
  };

  const handleAddTierCategorySlot = (tierKey: 'threeStar' | 'fourStar' | 'fiveStar') => {
    const star = tierKey === 'threeStar' ? 3 : tierKey === 'fourStar' ? 4 : 5;
    setItinerary(prev => {
      const { count, labels } = getTierOptionSlots(prev, tierKey);
      const nextLabel = `Option ${count + 1}`;
      const newLabels = [...labels, nextLabel];
      const currentPricingTiers = prev.pricingTiers || {};
      const existingTier: TierPricingData = { ...(currentPricingTiers[tierKey] || { totalCost: 0 }) };
      existingTier.optionLabels = newLabels;

      // Sync days so each non-excluded overnight day has a corresponding option slot ready
      const updatedDays = prev.days.map(d => {
        if (d.departureDetails?.enabled || d.excludeHotel) return d;
        const currentCatWise = d.categoryWiseHotels || {};
        const list = currentCatWise[tierKey] && currentCatWise[tierKey]!.length > 0
          ? [...currentCatWise[tierKey]!]
          : d.hotelTiers?.[tierKey]
            ? [{ ...d.hotelTiers[tierKey]! }]
            : [{
                name: '',
                city: d.overnightLocation,
                roomCategory: star === 3 ? 'Standard Room' : star === 5 ? 'Luxury Suite' : 'Deluxe Room',
                mealPlan: 'Breakfast Included (CP)',
                starCategory: star,
              }];
        while (list.length < newLabels.length) {
          const city = d.overnightLocation || d.destination;
          const cityHotels = hotels.filter(h => h.city.toLowerCase() === city.toLowerCase() && h.starCategory === star);
          const unused = cityHotels.find(h => !list.some(opt => opt.hotelId === h.id));
          list.push({
            hotelId: unused?.id,
            name: unused?.name || '',
            city,
            roomCategory: unused?.roomCategories?.[0] || (star === 3 ? 'Standard Room' : star === 5 ? 'Luxury Suite' : 'Deluxe Room'),
            mealPlan: unused?.mealPlans?.[0] || 'Breakfast Included (CP)',
            starCategory: star,
          });
        }
        return {
          ...d,
          categoryWiseHotels: {
            ...currentCatWise,
            [tierKey]: list,
          },
        };
      });

      return {
        ...prev,
        days: updatedDays,
        pricingTiers: {
          ...currentPricingTiers,
          [tierKey]: existingTier,
        },
      };
    });
  };

  const handleRenameTierCategorySlot = (
    tierKey: 'threeStar' | 'fourStar' | 'fiveStar',
    slotIdx: number,
    newLabel: string
  ) => {
    setItinerary(prev => {
      const { labels } = getTierOptionSlots(prev, tierKey);
      const nextLabels = [...labels];
      nextLabels[slotIdx] = newLabel;
      const currentPricingTiers = prev.pricingTiers || {};
      const existingTier: TierPricingData = { ...(currentPricingTiers[tierKey] || { totalCost: 0 }) };
      existingTier.optionLabels = nextLabels;
      return {
        ...prev,
        pricingTiers: {
          ...currentPricingTiers,
          [tierKey]: existingTier,
        },
      };
    });
  };

  const handleRemoveTierCategorySlot = (
    tierKey: 'threeStar' | 'fourStar' | 'fiveStar',
    slotIdx: number
  ) => {
    setItinerary(prev => {
      const { count, labels } = getTierOptionSlots(prev, tierKey);
      if (count <= 1) return prev;
      const nextLabels = labels.filter((_, idx) => idx !== slotIdx);
      const currentPricingTiers = prev.pricingTiers || {};
      const existingTier: TierPricingData = { ...(currentPricingTiers[tierKey] || { totalCost: 0 }) };
      existingTier.optionLabels = nextLabels;

      // Re-index optionPrices after slot removal
      const nextOptionPrices: Record<string, number> = {};
      for (let i = 0; i < count; i++) {
        if (i === slotIdx) continue;
        const val = existingTier.optionPrices?.[`opt-${i}`];
        if (val !== undefined) {
          const newIdx = i > slotIdx ? i - 1 : i;
          nextOptionPrices[`opt-${newIdx}`] = val;
        }
      }
      existingTier.optionPrices = nextOptionPrices;

      const prevActive = existingTier.activeOptionIndex ?? 0;
      const nextActive = prevActive === slotIdx ? 0 : prevActive > slotIdx ? prevActive - 1 : prevActive;
      existingTier.activeOptionIndex = nextActive;
      existingTier.activeOptionKey = `opt-${nextActive}`;

      const updatedDays = prev.days.map(d => {
        const currentCatWise = d.categoryWiseHotels || {};
        const list = currentCatWise[tierKey] ? [...currentCatWise[tierKey]!] : [];
        if (list.length > slotIdx && list.length > 1) {
          list.splice(slotIdx, 1);
          return {
            ...d,
            categoryWiseHotels: {
              ...currentCatWise,
              [tierKey]: list,
            },
          };
        }
        return d;
      });

      return {
        ...prev,
        days: updatedDays,
        pricingTiers: {
          ...currentPricingTiers,
          [tierKey]: existingTier,
        },
      };
    });
  };

  const handleCategoryOptionPriceChange = (
    tierKey: 'threeStar' | 'fourStar' | 'fiveStar',
    optIdx: number,
    price: number
  ) => {
    const optionKey = `opt-${optIdx}`;
    setItinerary(prev => {
      const currentPricingTiers = prev.pricingTiers || {
        threeStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fourStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fiveStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
      };
      const tierData: TierPricingData = {
        ...(currentPricingTiers[tierKey] || { totalCost: 0, transportCost: 0, accommodationCost: 0 }),
      };
      tierData.optionPrices = { ...(tierData.optionPrices || {}), [optionKey]: price };

      const activeIdx = tierData.activeOptionIndex ?? 0;
      const isActiveOption = activeIdx === optIdx;

      if (isActiveOption) {
        tierData.activeOptionIndex = optIdx;
        tierData.activeOptionKey = optionKey;
        tierData.totalCost = price;
        tierData.accommodationCost = Math.max(0, price - (tierData.transportCost || 0) - (tierData.flightCost || 0));
      }

      const updatedPricingTiers = { ...currentPricingTiers, [tierKey]: tierData };
      const activeTierKey = prev.selectedHotelTier === '3_star' ? 'threeStar' : prev.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';

      if (tierKey === activeTierKey && isActiveOption) {
        const payment = computePayment(price, prev.advancePaid);
        return {
          ...prev,
          pricingTiers: updatedPricingTiers,
          totalCost: price,
          accommodationRate: tierData.accommodationCost,
          ...payment,
        };
      }

      return {
        ...prev,
        pricingTiers: updatedPricingTiers,
      };
    });
  };

  const handleSelectCategoryOption = (
    tierKey: 'threeStar' | 'fourStar' | 'fiveStar',
    optIdx: number,
    fallbackPrice?: number
  ) => {
    const optionKey = `opt-${optIdx}`;
    const starTier: HotelStarTier = tierKey === 'threeStar' ? '3_star' : tierKey === 'fiveStar' ? '5_star' : '4_star';
    setItinerary(prev => {
      const currentPricingTiers = prev.pricingTiers || {
        threeStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fourStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
        fiveStar: { totalCost: 0, transportCost: 0, accommodationCost: 0 },
      };
      const tierData: TierPricingData = {
        ...(currentPricingTiers[tierKey] || { totalCost: 0, transportCost: 0, accommodationCost: 0 }),
      };
      tierData.activeOptionIndex = optIdx;
      tierData.activeOptionKey = optionKey;
      const optPrice = tierData.optionPrices?.[optionKey] ?? fallbackPrice ?? tierData.totalCost ?? 0;
      tierData.totalCost = optPrice;
      tierData.accommodationCost = Math.max(0, optPrice - (tierData.transportCost || 0) - (tierData.flightCost || 0));

      // Sync active option's hotel per day onto day.hotel for Single-Tier & Voucher compatibility
      const updatedDays = prev.days.map(d => {
        const catHotel = d.categoryWiseHotels?.[tierKey]?.[optIdx] || d.categoryWiseHotels?.[tierKey]?.[0];
        if (!catHotel) return d;
        return { ...d, hotel: catHotel };
      });

      const updatedPricingTiers = { ...currentPricingTiers, [tierKey]: tierData };
      const payment = computePayment(optPrice, prev.advancePaid);
      return {
        ...prev,
        days: updatedDays,
        selectedHotelTier: starTier,
        pricingTiers: updatedPricingTiers,
        totalCost: optPrice,
        transportRate: tierData.transportCost,
        accommodationRate: tierData.accommodationCost,
        ...payment,
      };
    });
  };

  const computeLumpSumTotalCost = (
    trans: number,
    accom: number,
    flight: number,
    comps?: LumpSumPricingComponents
  ): number => {
    let total = 0;
    if (comps?.car !== false) total += Math.max(0, trans || 0);
    if (comps?.hotel !== false) total += Math.max(0, accom || 0);
    if (comps?.flight) total += Math.max(0, flight || 0);
    return total;
  };

  const handleToggleLumpSumComponent = (component: 'hotel' | 'car' | 'flight', enabled: boolean) => {
    setItinerary(prev => {
      const currentComps: LumpSumPricingComponents = {
        hotel: prev.lumpSumComponents?.hotel !== false,
        car: prev.lumpSumComponents?.car !== false,
        flight: prev.lumpSumComponents?.flight ?? Boolean(prev.flightRate && prev.flightRate > 0),
      };
      const updatedComps: LumpSumPricingComponents = {
        ...currentComps,
        [component]: enabled
      };
      const newTotal = computeLumpSumTotalCost(
        prev.transportRate ?? 0,
        prev.accommodationRate ?? 0,
        prev.flightRate ?? 0,
        updatedComps
      );
      const payment = computePayment(newTotal, prev.advancePaid);
      return {
        ...prev,
        lumpSumComponents: updatedComps,
        totalCost: newTotal,
        ...payment
      };
    });
  };

  const handleToggleItemizedSplit = (enabled: boolean) => {
    setItinerary(prev => {
      let tRate = prev.transportRate;
      let aRate = prev.accommodationRate;
      let fRate = prev.flightRate ?? 0;
      if (tRate === undefined || aRate === undefined) {
        tRate = Math.round(prev.totalCost * 0.4);
        aRate = Math.max(0, prev.totalCost - tRate - fRate);
      }
      return {
        ...prev,
        itemizedPriceSplit: enabled,
        costDisplayType: enabled ? 'itemized_split' : 'total_only',
        transportRate: tRate,
        accommodationRate: aRate,
        flightRate: fRate
      };
    });
  };

  const handleTransportRateChange = (val: number) => {
    setItinerary(prev => {
      const newTotal = computeLumpSumTotalCost(
        val,
        prev.accommodationRate ?? 0,
        prev.flightRate ?? 0,
        prev.lumpSumComponents
      );
      const payment = computePayment(newTotal, prev.advancePaid);
      return {
        ...prev,
        transportRate: val,
        totalCost: newTotal,
        ...payment
      };
    });
  };

  const handleAccommodationRateChange = (val: number) => {
    setItinerary(prev => {
      const newTotal = computeLumpSumTotalCost(
        prev.transportRate ?? 0,
        val,
        prev.flightRate ?? 0,
        prev.lumpSumComponents
      );
      const payment = computePayment(newTotal, prev.advancePaid);
      return {
        ...prev,
        accommodationRate: val,
        totalCost: newTotal,
        ...payment
      };
    });
  };

  const handleFlightRateChange = (val: number) => {
    setItinerary(prev => {
      const newTotal = computeLumpSumTotalCost(
        prev.transportRate ?? 0,
        prev.accommodationRate ?? 0,
        val,
        prev.lumpSumComponents
      );
      const payment = computePayment(newTotal, prev.advancePaid);
      return {
        ...prev,
        flightRate: val,
        totalCost: newTotal,
        ...payment
      };
    });
  };

  const handleAdvancePaidChange = (val: number) => {
    const payment = computePayment(itinerary.totalCost, val);
    setItinerary(prev => ({
      ...prev,
      advancePaid: val,
      ...payment
    }));
  };

  // Vehicle change handler
  const handleVehicleChange = (
    brand: string,
    model: string,
    category: string,
    custom?: string,
    customFields?: { brand?: string; model?: string; capacity?: string }
  ) => {
    const isCustom = brand === 'Others' || brand === 'Other';
    let display = '';
    if (brand === 'Vehicle Not Selected Yet') {
      display = 'Vehicle Not Selected Yet';
    } else if (isCustom) {
      const cBrand = customFields?.brand ?? '';
      const cModel = customFields?.model ?? '';
      const cCap = customFields?.capacity ?? '';
      const combined = [cBrand, cModel].map(s => s.trim()).filter(Boolean).join(' ') || (custom || '').trim();
      if (combined) {
        display = cCap.trim()
          ? `${combined} (${cCap.trim()}) – Private Air-Conditioned ${category}`
          : `${combined} – Private Air-Conditioned ${category}`;
      } else {
        display = `Custom ${category} – Private Air-Conditioned`;
      }
    } else {
      display = `${brand} ${model} – Private Air-Conditioned ${category}`;
    }
    setItinerary(prev => ({
      ...prev,
      vehicleBrand: brand,
      vehicleModel: model,
      vehicleCategory: category,
      customVehicle: isCustom ? custom : undefined,
      customVehicleBrand: isCustom ? customFields?.brand : undefined,
      customVehicleModel: isCustom ? customFields?.model : undefined,
      customVehicleCapacity: isCustom ? customFields?.capacity : undefined,
      vehicleDisplay: display
    }));
  };

  // Passenger children ages management
  const handleChildrenCountChange = (count: number) => {
    const currentDetails = [...itinerary.childrenDetails];
    if (count > currentDetails.length) {
      for (let i = currentDetails.length; i < count; i++) {
        currentDetails.push({ id: `c-${i + 1}`, age: 0 });
      }
    } else if (count < currentDetails.length) {
      currentDetails.splice(count);
    }
    const pax = computePax(itinerary.adults, count, currentDetails);
    setItinerary(prev => ({
      ...prev,
      children: count,
      childrenDetails: currentDetails,
      ...pax
    }));
  };

  const updateChildAge = (index: number, age: number) => {
    const updated = [...itinerary.childrenDetails];
    if (updated[index]) {
      updated[index].age = age;
      const pax = computePax(itinerary.adults, itinerary.children, updated);
      setItinerary(prev => ({
        ...prev,
        childrenDetails: updated,
        ...pax
      }));
    }
  };

  // Day Operations
  const handleAddDay = () => {
    const nextDayNum = itinerary.days.length + 1;
    const lastDay = itinerary.days[itinerary.days.length - 1];
    const defaultDest = lastDay ? lastDay.overnightLocation || lastDay.destination : 'Delhi';

    const newDay: ItineraryDay = {
      id: 'day-' + Date.now() + '-' + nextDayNum,
      dayNumber: nextDayNum,
      title: `Day ${nextDayNum} Sightseeing`,
      destination: defaultDest,
      attractionIds: [],
      attractionNames: [],
      description: '',
      isOvernightSameLocation: true,
      overnightLocation: defaultDest,
      meals: { breakfast: false, lunch: false, dinner: false, note: '' },
      images: []
    };
    newDay.description = generateAutoDayDescription(newDay, nextDayNum - 1, nextDayNum, itinerary.includeHotels);

    const updatedDays = [...itinerary.days, newDay];
    setItinerary(prev => ({
      ...prev,
      days: updatedDays,
      daysCount: updatedDays.length,
      durationText: `${updatedDays.length - 1} Nights / ${updatedDays.length} Days`
    }));
  };

  // Add Day directly after a specific Day
  const handleAddDayAfter = (afterIndex: number) => {
    const prevDay = itinerary.days[afterIndex];
    const defaultDest = prevDay ? (prevDay.overnightLocation || prevDay.destination) : 'Delhi';
    const nextDayNum = afterIndex + 2;

    const newDay: ItineraryDay = {
      id: 'day-' + Date.now() + '-' + nextDayNum,
      dayNumber: nextDayNum,
      title: `Day ${nextDayNum} Sightseeing`,
      destination: defaultDest,
      attractionIds: [],
      attractionNames: [],
      description: '',
      isOvernightSameLocation: true,
      overnightLocation: defaultDest,
      meals: { breakfast: false, lunch: false, dinner: false, note: '' },
      images: []
    };
    newDay.description = generateAutoDayDescription(newDay, afterIndex + 1, itinerary.days.length + 1, itinerary.includeHotels);

    const newDays = [...itinerary.days];
    newDays.splice(afterIndex + 1, 0, newDay);
    newDays.forEach((d, idx) => {
      d.dayNumber = idx + 1;
    });

    setItinerary(prev => ({
      ...prev,
      days: newDays,
      daysCount: newDays.length,
      durationText: `${newDays.length - 1} Nights / ${newDays.length} Days`
    }));
  };

  const handleDuplicateDay = (index: number) => {
    const target = itinerary.days[index];
    if (!target) return;
    const newDay: ItineraryDay = {
      ...JSON.parse(JSON.stringify(target)),
      id: 'day-' + Date.now(),
      dayNumber: itinerary.days.length + 1,
      title: `${target.title} (Continued)`
    };

    const newDays = [...itinerary.days];
    newDays.splice(index + 1, 0, newDay);
    newDays.forEach((d, idx) => {
      d.dayNumber = idx + 1;
    });

    setItinerary(prev => ({ ...prev, days: newDays, daysCount: newDays.length }));
  };

  const handleDeleteDay = (index: number) => {
    if (itinerary.days.length <= 1) {
      alert('An itinerary must contain at least one day.');
      return;
    }
    const updated = itinerary.days.filter((_, idx) => idx !== index);
    updated.forEach((d, idx) => {
      d.dayNumber = idx + 1;
    });
    setItinerary(prev => ({ ...prev, days: updated, daysCount: updated.length }));
  };

  const handleMoveDay = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= itinerary.days.length) return;

    const updated = [...itinerary.days];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;

    updated.forEach((d, idx) => {
      d.dayNumber = idx + 1;
    });

    setItinerary(prev => ({ ...prev, days: updated }));
  };

  // Update field in a day
  const handleUpdateDayField = (dayIndex: number, field: keyof ItineraryDay, value: any) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex], [field]: value };

    // Automatic Transfer Calculation when overnight location differs
    if (field === 'isOvernightSameLocation' || field === 'destination' || field === 'overnightLocation') {
      let dest = targetDay.destination;
      let overLoc = targetDay.overnightLocation;
      let isSame = targetDay.isOvernightSameLocation;

      if (field === 'destination') {
        dest = value;
        targetDay.destination = value;
        const matchingDest = destinations.find(d => 
          d.name.toLowerCase() === (value || '').toLowerCase() || 
          d.id.toLowerCase() === (value || '').toLowerCase()
        );
        if (matchingDest) {
          targetDay.destinationDescription = matchingDest.shortDescription || matchingDest.detailedDescription;
        }
        if (targetDay.isOvernightSameLocation) {
          overLoc = value;
          targetDay.overnightLocation = value;
        }
      } else if (field === 'isOvernightSameLocation') {
        isSame = value;
        targetDay.isOvernightSameLocation = value;
        if (value) {
          overLoc = targetDay.destination;
          targetDay.overnightLocation = targetDay.destination;
        }
      } else if (field === 'overnightLocation') {
        overLoc = value;
        targetDay.overnightLocation = value;
        targetDay.isOvernightSameLocation = (value.toLowerCase() === targetDay.destination.toLowerCase());
        isSame = targetDay.isOvernightSameLocation;

        // Auto update hotel if overnight city changes and current hotel is in a different city
        if (targetDay.hotel && targetDay.hotel.city && targetDay.hotel.city.toLowerCase() !== value.toLowerCase()) {
          const matchingH = hotels.find(h => h.city.toLowerCase() === value.toLowerCase());
          if (matchingH) {
            targetDay.hotel = {
              hotelId: matchingH.id,
              name: matchingH.name,
              city: matchingH.city,
              roomCategory: matchingH.roomCategories[0] || 'Deluxe Room',
              mealPlan: matchingH.mealPlans[0] || 'Breakfast Included (CP)',
              starCategory: matchingH.starCategory
            };
          }
        }
      }

      if (!isSame && dest && overLoc && dest.toLowerCase() !== overLoc.toLowerCase()) {
        const routeKey = `${dest.toLowerCase()}-${overLoc.toLowerCase()}`.replace(/\s+/g, '-');
        const reverseKey = `${overLoc.toLowerCase()}-${dest.toLowerCase()}`.replace(/\s+/g, '-');
        const routeData = INTERCITY_ROUTES[routeKey] || INTERCITY_ROUTES[reverseKey] || PRESET_ROUTES[routeKey] || PRESET_ROUTES[reverseKey];

        targetDay.transfer = {
          from: dest,
          to: overLoc,
          distanceKm: routeData ? routeData.distanceKm : 220,
          driveTime: routeData ? routeData.driveTime : '4–5 Hours',
          description: `After sightseeing in ${dest}, embark on your drive to ${overLoc} for overnight stay.`
        };
      } else {
        targetDay.transfer = undefined;
      }

      // Automatically update the sightseeing description when destination or overnight changes!
      targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);
    }

    // Automatically update the sightseeing description when meal selections change!
    if (field === 'meals') {
      targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);
    }

    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  // Day 1 Arrival details toggle & update
  const handleUpdateArrivalDetails = (dayIndex: number, partialArrival: Partial<DayArrivalDetails>) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentArrival = targetDay.arrivalDetails || {
        enabled: true,
        transitType: 'flight',
        point: 'Airport',
        flightOrTrainNumber: '',
        arrivalTime: '',
        includeHotelCheckIn: true,
        checkInTiming: 'before_sightseeing'
      };

      const newArrival: DayArrivalDetails = { ...currentArrival, ...partialArrival };

      // Ensure transitType and point remain synchronized
      if (partialArrival.transitType && !partialArrival.point) {
        if (partialArrival.transitType === 'flight' && (newArrival.point === 'Railway Station' || newArrival.point === 'Bus Terminal')) {
          newArrival.point = 'Airport';
        } else if (partialArrival.transitType === 'train' && (newArrival.point === 'Airport' || newArrival.point === 'Bus Terminal')) {
          newArrival.point = 'Railway Station';
        } else if (partialArrival.transitType === 'bus' && (newArrival.point === 'Airport' || newArrival.point === 'Railway Station')) {
          newArrival.point = 'Bus Terminal';
        }
      } else if (partialArrival.point && !partialArrival.transitType) {
        if (partialArrival.point === 'Airport') {
          newArrival.transitType = 'flight';
        } else if (partialArrival.point === 'Railway Station') {
          newArrival.transitType = 'train';
        } else if (partialArrival.point === 'Bus Terminal') {
          newArrival.transitType = 'bus';
        }
      }

      // If active transport mode changed, clear stale locations and carrier numbers
      if (partialArrival.transitType && partialArrival.transitType !== currentArrival.transitType) {
        if (newArrival.pickupLocation) {
          if (newArrival.transitType === 'train' && /airport|terminal|bus/i.test(newArrival.pickupLocation)) newArrival.pickupLocation = '';
          else if (newArrival.transitType === 'bus' && /airport|station|railway/i.test(newArrival.pickupLocation)) newArrival.pickupLocation = '';
          else if (newArrival.transitType === 'flight' && /station|railway|terminal|bus/i.test(newArrival.pickupLocation)) newArrival.pickupLocation = '';
        }
        if (newArrival.flightOrTrainNumber) {
          if (newArrival.transitType === 'train' && /^(indigo|air\s*india|vistara|spicejet|akasa|zingbus|6e|ai|uk|sg|\b(6e|ai|uk|sg)[- ]?\d+)/i.test(newArrival.flightOrTrainNumber)) {
            newArrival.flightOrTrainNumber = '';
          } else if (newArrival.transitType === 'bus' && /^(indigo|air\s*india|vistara|spicejet|akasa|12002|20171|6e|ai|uk|sg)/i.test(newArrival.flightOrTrainNumber)) {
            newArrival.flightOrTrainNumber = '';
          } else if (newArrival.transitType === 'flight' && /^(zingbus|intrcity|12002|20171|dl-)/i.test(newArrival.flightOrTrainNumber)) {
            newArrival.flightOrTrainNumber = '';
          }
        }
      }

      targetDay.arrivalDetails = newArrival;
      const syncedDesc = syncArrivalDescription(targetDay.description || '', targetDay, dayIndex, updatedDays.length, prev.includeHotels);
      targetDay.description = ensureOvernightStayText(syncedDesc, targetDay);

      updatedDays[dayIndex] = targetDay;
      return { ...prev, days: updatedDays };
    });
  };

  // Final Day / Any Day Departure details toggle & update
  const handleUpdateDepartureDetails = (dayIndex: number, partialDeparture: Partial<DayDepartureDetails>) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentDeparture = targetDay.departureDetails || {
        enabled: false,
        transitType: 'flight',
        point: 'Airport',
        flightOrTrainNumber: '',
        departureTime: '',
        dropLocation: ''
      };

      const newDeparture: DayDepartureDetails = { ...currentDeparture, ...partialDeparture };

      // Ensure transitType and point remain synchronized
      if (partialDeparture.transitType && !partialDeparture.point) {
        if (partialDeparture.transitType === 'flight' && (newDeparture.point === 'Railway Station' || newDeparture.point === 'Bus Terminal')) {
          newDeparture.point = 'Airport';
        } else if (partialDeparture.transitType === 'train' && (newDeparture.point === 'Airport' || newDeparture.point === 'Bus Terminal')) {
          newDeparture.point = 'Railway Station';
        } else if (partialDeparture.transitType === 'bus' && (newDeparture.point === 'Airport' || newDeparture.point === 'Railway Station')) {
          newDeparture.point = 'Bus Terminal';
        }
      } else if (partialDeparture.point && !partialDeparture.transitType) {
        if (partialDeparture.point === 'Airport') {
          newDeparture.transitType = 'flight';
        } else if (partialDeparture.point === 'Railway Station') {
          newDeparture.transitType = 'train';
        } else if (partialDeparture.point === 'Bus Terminal') {
          newDeparture.transitType = 'bus';
        }
      }

      // If active transport mode changed, clear stale locations and carrier numbers
      if (partialDeparture.transitType && partialDeparture.transitType !== currentDeparture.transitType) {
        if (newDeparture.dropLocation) {
          if (newDeparture.transitType === 'train' && /airport|terminal|bus/i.test(newDeparture.dropLocation)) newDeparture.dropLocation = '';
          else if (newDeparture.transitType === 'bus' && /airport|station|railway/i.test(newDeparture.dropLocation)) newDeparture.dropLocation = '';
          else if (newDeparture.transitType === 'flight' && /station|railway|terminal|bus/i.test(newDeparture.dropLocation)) newDeparture.dropLocation = '';
        }
        if (newDeparture.flightOrTrainNumber) {
          if (newDeparture.transitType === 'train' && /^(indigo|air\s*india|vistara|spicejet|akasa|zingbus|6e|ai|uk|sg|\b(6e|ai|uk|sg)[- ]?\d+)/i.test(newDeparture.flightOrTrainNumber)) {
            newDeparture.flightOrTrainNumber = '';
          } else if (newDeparture.transitType === 'bus' && /^(indigo|air\s*india|vistara|spicejet|akasa|12002|20171|6e|ai|uk|sg)/i.test(newDeparture.flightOrTrainNumber)) {
            newDeparture.flightOrTrainNumber = '';
          } else if (newDeparture.transitType === 'flight' && /^(zingbus|intrcity|12002|20171|dl-)/i.test(newDeparture.flightOrTrainNumber)) {
            newDeparture.flightOrTrainNumber = '';
          }
        }
      }

      // Auto-sync return flight details entered in form when Departure option is toggled or updated
      const depFlight = prev.flightBookings?.flights?.find(f => f.type === 'departure');
      if (newDeparture.enabled) {
        if (depFlight && newDeparture.transitType === 'flight') {
          const autoFlightNum = `${depFlight.airline || ''} ${depFlight.flightNumber || ''}`.trim();
          if (!newDeparture.flightOrTrainNumber && autoFlightNum) {
            newDeparture.flightOrTrainNumber = autoFlightNum;
          }
          if (!newDeparture.departureTime && depFlight.departureTime) {
            newDeparture.departureTime = depFlight.departureTime;
          }
          if (!newDeparture.dropLocation && depFlight.departureCity) {
            newDeparture.dropLocation = depFlight.departureCity;
          }
          if (!newDeparture.point) {
            newDeparture.point = 'Airport';
          }
        }
        // When Departure is active on this day: disable/clear hotel selection & overnight stay
        delete targetDay.hotel;
        delete targetDay.hotelTiers;
      }

      targetDay.departureDetails = newDeparture;
      const syncedDesc = syncDepartureDescription(targetDay.description || '', targetDay, dayIndex, updatedDays.length, prev.includeHotels);
      targetDay.description = ensureOvernightStayText(syncedDesc, targetDay);

      updatedDays[dayIndex] = targetDay;

      // Two-way sync: If user typed in departure flight number or time, sync back to return flight in flightBookings
      let updatedFlightBookings = prev.flightBookings;
      if (depFlight && newDeparture.transitType === 'flight' && (partialDeparture.flightOrTrainNumber !== undefined || partialDeparture.departureTime !== undefined)) {
        const updatedFlights = (prev.flightBookings?.flights || []).map(fl => {
          if (fl.type === 'departure') {
            const updated = { ...fl };
            if (partialDeparture.departureTime !== undefined) {
              updated.departureTime = partialDeparture.departureTime;
            }
            if (partialDeparture.flightOrTrainNumber !== undefined) {
              const parts = partialDeparture.flightOrTrainNumber.trim().split(/\s+/);
              if (parts.length > 1) {
                updated.airline = parts.slice(0, -1).join(' ');
                updated.flightNumber = parts[parts.length - 1];
              } else if (parts.length === 1 && parts[0]) {
                updated.flightNumber = parts[0];
              }
            }
            return updated;
          }
          return fl;
        });
        updatedFlightBookings = { ...prev.flightBookings!, flights: updatedFlights };
      }

      return { ...prev, days: updatedDays, flightBookings: updatedFlightBookings };
    });
  };

  // Toggle exclude hotel for a specific day
  const handleToggleDayExcludeHotel = (dayIndex: number, excluded: boolean) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex], excludeHotel: excluded };
      if (targetDay.description && targetDay.description.trim()) {
        targetDay.description = ensureOvernightStayText(targetDay.description, targetDay);
      } else {
        const autoDesc = generateAutoDayDescription(targetDay, dayIndex, updatedDays.length, prev.includeHotels);
        targetDay.description = ensureOvernightStayText(autoDesc, targetDay);
      }
      updatedDays[dayIndex] = targetDay;
      return { ...prev, days: updatedDays };
    });
  };

  // Tour-level Transit Booking Handlers (Flights, Railway, Bus booked by us)
  const handleToggleBookedByUs = (mode: 'flights' | 'railway' | 'bus', enabled: boolean) => {
    setItinerary(prev => {
      const current = prev.flightBookings || {
        flightsBookedByUs: false,
        railwayBookedByUs: false,
        busBookedByUs: false,
        flights: []
      };

      const updatedBooked = {
        ...current,
        flightsBookedByUs: mode === 'flights' ? enabled : Boolean(current.flightsBookedByUs),
        railwayBookedByUs: mode === 'railway' ? enabled : Boolean(current.railwayBookedByUs),
        busBookedByUs: mode === 'bus' ? enabled : Boolean(current.busBookedByUs),
      };

      let flights = [...(current.flights || [])];
      let updatedDays = [...prev.days];

      if (enabled && flights.length === 0) {
        const firstCity = prev.days[0]?.destination || 'Delhi';
        const lastCity = prev.days[prev.days.length - 1]?.destination || 'Delhi';

        if (mode === 'railway') {
          flights = [
            {
              id: 'fl-' + Date.now() + '-1',
              type: 'arrival',
              transitType: 'train',
              sectorTitle: `Inbound Train (to ${firstCity})`,
              airline: 'Vande Bharat Express',
              flightNumber: '20171',
              departureCity: 'Mumbai Central (MMCT)',
              departureDate: prev.startDate || '',
              departureTime: '06:00 AM',
              arrivalCity: `${firstCity} Junction (NDLS)`,
              arrivalDate: prev.startDate || '',
              arrivalTime: '14:15 PM',
              pnr: '284-8291034',
              cabinClass: 'Executive AC Chair Car',
              baggage: 'Personal Luggage Included',
              notes: 'Confirmed e-ticket'
            },
            {
              id: 'fl-' + Date.now() + '-2',
              type: 'departure',
              transitType: 'train',
              sectorTitle: `Outbound Train (from ${lastCity})`,
              airline: 'Shatabdi Express',
              flightNumber: '12002',
              departureCity: `${lastCity} Station`,
              departureDate: prev.endDate || '',
              departureTime: '17:30 PM',
              arrivalCity: 'Mumbai Central (MMCT)',
              arrivalDate: prev.endDate || '',
              arrivalTime: '23:45 PM',
              pnr: '284-9102834',
              cabinClass: 'Executive AC Chair Car',
              baggage: 'Personal Luggage Included',
              notes: 'Confirmed e-ticket'
            }
          ];
        } else if (mode === 'bus') {
          flights = [
            {
              id: 'fl-' + Date.now() + '-1',
              type: 'arrival',
              transitType: 'bus',
              sectorTitle: `Inbound Inter-City Coach (to ${firstCity})`,
              airline: 'Zingbus Premium',
              flightNumber: 'DL-01-A-1234',
              departureCity: 'Jaipur Sindhi Camp',
              departureDate: prev.startDate || '',
              departureTime: '06:30 AM',
              arrivalCity: `${firstCity} ISBT Terminal`,
              arrivalDate: prev.startDate || '',
              arrivalTime: '11:45 AM',
              pnr: 'ZB-48201',
              cabinClass: 'AC Multi-Axle Sleeper',
              baggage: '2 Check-in Bags Included',
              notes: 'Confirmed e-ticket'
            },
            {
              id: 'fl-' + Date.now() + '-2',
              type: 'departure',
              transitType: 'bus',
              sectorTitle: `Outbound Inter-City Coach (from ${lastCity})`,
              airline: 'Intrcity SmartBus',
              flightNumber: 'DL-01-B-5678',
              departureCity: `${lastCity} ISBT Terminal`,
              departureDate: prev.endDate || '',
              departureTime: '18:00 PM',
              arrivalCity: 'Jaipur Sindhi Camp',
              arrivalDate: prev.endDate || '',
              arrivalTime: '23:15 PM',
              pnr: 'IC-91823',
              cabinClass: 'AC Multi-Axle Sleeper',
              baggage: '2 Check-in Bags Included',
              notes: 'Confirmed e-ticket'
            }
          ];
        } else {
          flights = [
            {
              id: 'fl-' + Date.now() + '-1',
              type: 'arrival',
              transitType: 'flight',
              sectorTitle: `Inbound / Arrival Flight (to ${firstCity})`,
              airline: 'IndiGo',
              flightNumber: '6E-204',
              departureCity: 'Mumbai (BOM)',
              departureDate: prev.startDate || '',
              departureTime: '07:15 AM',
              arrivalCity: `${firstCity} (Airport)`,
              arrivalDate: prev.startDate || '',
              arrivalTime: '09:30 AM',
              pnr: '6E-DIR204',
              cabinClass: 'Economy',
              baggage: '15 Kg Check-in + 7 Kg Cabin',
              notes: 'Confirmed e-ticket'
            },
            {
              id: 'fl-' + Date.now() + '-2',
              type: 'departure',
              transitType: 'flight',
              sectorTitle: `Outbound / Return Flight (from ${lastCity})`,
              airline: 'Air India',
              flightNumber: 'AI-402',
              departureCity: `${lastCity} (Airport)`,
              departureDate: prev.endDate || '',
              departureTime: '18:45 PM',
              arrivalCity: 'Mumbai (BOM)',
              arrivalDate: prev.endDate || '',
              arrivalTime: '20:55 PM',
              pnr: 'AI-DIR402',
              cabinClass: 'Economy',
              baggage: '15 Kg Check-in + 7 Kg Cabin',
              notes: 'Confirmed e-ticket'
            }
          ];
        }
      } else if (enabled && flights.length > 0) {
        const firstCity = prev.days[0]?.destination || 'Delhi';
        const lastCity = prev.days[prev.days.length - 1]?.destination || 'Delhi';
        const targetTransit: 'train' | 'bus' | 'flight' = mode === 'railway' ? 'train' : mode === 'bus' ? 'bus' : 'flight';

        flights = flights.map(fl => {
          if (fl.type === 'arrival') {
            if (targetTransit === 'train') {
              return {
                ...fl,
                transitType: 'train',
                sectorTitle: `Inbound Train (to ${firstCity})`,
                airline: 'Vande Bharat Express',
                flightNumber: '20171',
                arrivalCity: `${firstCity} Junction (NDLS)`,
                cabinClass: 'Executive AC Chair Car'
              };
            } else if (targetTransit === 'bus') {
              return {
                ...fl,
                transitType: 'bus',
                sectorTitle: `Inbound Inter-City Coach (to ${firstCity})`,
                airline: 'Zingbus Premium',
                flightNumber: 'DL-01-A-1234',
                arrivalCity: `${firstCity} ISBT Terminal`,
                cabinClass: 'AC Multi-Axle Sleeper'
              };
            } else {
              return {
                ...fl,
                transitType: 'flight',
                sectorTitle: `Inbound / Arrival Flight (to ${firstCity})`,
                airline: 'IndiGo',
                flightNumber: '6E-204',
                arrivalCity: `${firstCity} (Airport)`,
                cabinClass: 'Economy'
              };
            }
          } else if (fl.type === 'departure') {
            if (targetTransit === 'train') {
              return {
                ...fl,
                transitType: 'train',
                sectorTitle: `Outbound Train (from ${lastCity})`,
                airline: 'Shatabdi Express',
                flightNumber: '12002',
                departureCity: `${lastCity} Station`,
                cabinClass: 'Executive AC Chair Car'
              };
            } else if (targetTransit === 'bus') {
              return {
                ...fl,
                transitType: 'bus',
                sectorTitle: `Outbound Inter-City Coach (from ${lastCity})`,
                airline: 'Intrcity SmartBus',
                flightNumber: 'DL-01-B-5678',
                departureCity: `${lastCity} ISBT Terminal`,
                cabinClass: 'AC Multi-Axle Sleeper'
              };
            } else {
              return {
                ...fl,
                transitType: 'flight',
                sectorTitle: `Outbound / Return Flight (from ${lastCity})`,
                airline: 'Air India',
                flightNumber: 'AI-402',
                departureCity: `${lastCity} (Airport)`,
                cabinClass: 'Economy'
              };
            }
          }
          return { ...fl, transitType: targetTransit };
        });
      }

      // Automatically sync to arrival day and departure day
      if (enabled && flights.length > 0 && updatedDays.length > 0) {
        const depSector = flights.find(f => f.type === 'departure');
        const arrSector = flights.find(f => f.type === 'arrival');

        const pointForTransit = (transit?: string) =>
          transit === 'bus' ? 'Bus Terminal' : transit === 'train' ? 'Railway Station' : 'Airport';

        if (arrSector && updatedDays[0]) {
          const day1 = { ...updatedDays[0] };
          const transitT = arrSector.transitType || (mode === 'railway' ? 'train' : mode === 'bus' ? 'bus' : 'flight');
          let cleanPickup = arrSector.arrivalCity || '';
          if (transitT === 'train' && /airport|terminal|bus/i.test(cleanPickup)) cleanPickup = '';
          else if (transitT === 'bus' && /airport|station|railway/i.test(cleanPickup)) cleanPickup = '';
          else if (transitT === 'flight' && /station|railway|terminal|bus/i.test(cleanPickup)) cleanPickup = '';

          day1.arrivalDetails = {
            enabled: true,
            transitType: transitT,
            point: pointForTransit(transitT),
            flightOrTrainNumber: `${arrSector.airline || ''} ${arrSector.flightNumber || ''}`.trim(),
            arrivalTime: arrSector.arrivalTime || '',
            pickupLocation: cleanPickup,
            includeHotelCheckIn: day1.arrivalDetails?.includeHotelCheckIn ?? true,
            checkInTiming: day1.arrivalDetails?.checkInTiming || 'before_sightseeing'
          };
          const syncedDesc = syncArrivalDescription(day1.description || '', day1, 0, updatedDays.length, prev.includeHotels);
          day1.description = ensureOvernightStayText(syncedDesc, day1);
          updatedDays[0] = day1;
        }

        const lastIdx = updatedDays.length - 1;
        if (depSector && updatedDays[lastIdx]) {
          const lastDay = { ...updatedDays[lastIdx] };
          const wasEnabled = Boolean(lastDay.departureDetails?.enabled);
          const transitT = depSector.transitType || (mode === 'railway' ? 'train' : mode === 'bus' ? 'bus' : 'flight');
          let cleanDrop = depSector.departureCity || '';
          if (transitT === 'train' && /airport|terminal|bus/i.test(cleanDrop)) cleanDrop = '';
          else if (transitT === 'bus' && /airport|station|railway/i.test(cleanDrop)) cleanDrop = '';
          else if (transitT === 'flight' && /station|railway|terminal|bus/i.test(cleanDrop)) cleanDrop = '';

          lastDay.departureDetails = {
            enabled: wasEnabled,
            transitType: transitT,
            point: pointForTransit(transitT),
            flightOrTrainNumber: `${depSector.airline || ''} ${depSector.flightNumber || ''}`.trim(),
            departureTime: depSector.departureTime || '',
            dropLocation: cleanDrop
          };
          if (wasEnabled) {
            delete lastDay.hotel;
            delete lastDay.hotelTiers;
          }
          const syncedDesc = syncDepartureDescription(lastDay.description || '', lastDay, lastIdx, updatedDays.length, prev.includeHotels);
          lastDay.description = ensureOvernightStayText(syncedDesc, lastDay);
          updatedDays[lastIdx] = lastDay;
        }
      }

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...updatedBooked,
          flights
        }
      };
    });
  };

  // Outbound / Return logistics toggle (Flights, Railway, Bus booked by us)
  const handleToggleOutbound = (enabled: boolean) => {
    setItinerary(prev => {
      const current = prev.flightBookings || {
        flightsBookedByUs: false,
        railwayBookedByUs: false,
        busBookedByUs: false,
        outboundBookedByUs: false,
        flights: []
      };

      const primaryMode = current.railwayBookedByUs ? 'railway' : current.busBookedByUs ? 'bus' : 'flights';
      let flights = [...(current.flights || [])];
      let updatedDays = [...prev.days];

      if (enabled) {
        // If outbound flight doesn't exist, create it
        let depSector = flights.find(f => f.type === 'departure');
        if (!depSector) {
          const lastCity = prev.days[prev.days.length - 1]?.destination || 'Delhi';
          const transitT = primaryMode === 'railway' ? 'train' : primaryMode === 'bus' ? 'bus' : 'flight';
          depSector = {
            id: 'fl-' + Date.now() + '-outbound',
            type: 'departure',
            transitType: transitT,
            sectorTitle: `Outbound / Return ${transitT === 'train' ? 'Train' : transitT === 'bus' ? 'Coach' : 'Flight'} (from ${lastCity})`,
            airline: transitT === 'train' ? 'Shatabdi Express' : transitT === 'bus' ? 'Intrcity SmartBus' : 'Air India',
            flightNumber: transitT === 'train' ? '12002' : transitT === 'bus' ? 'DL-01-B-5678' : 'AI-402',
            departureCity: `${lastCity} ${transitT === 'bus' ? 'ISBT Terminal' : transitT === 'train' ? 'Railway Station' : '(Airport)'}`,
            departureDate: prev.endDate || '',
            departureTime: '18:45 PM',
            arrivalCity: `Origin City ${transitT === 'bus' ? 'Bus Stand' : transitT === 'train' ? 'Central Station' : '(Airport)'}`,
            arrivalDate: prev.endDate || '',
            arrivalTime: '21:30 PM',
            pnr: transitT === 'bus' ? 'IC-91823' : transitT === 'train' ? '284-9102834' : 'AI-DIR402',
            cabinClass: transitT === 'train' ? 'Executive AC Chair Car' : transitT === 'bus' ? 'AC Multi-Axle Sleeper' : 'Economy',
            baggage: transitT === 'bus' ? '2 Check-in Bags Included' : transitT === 'train' ? 'Personal Luggage Included' : '15 Kg Check-in + 7 Kg Cabin',
            notes: 'Confirmed outbound ticket'
          };
          flights.push(depSector);
        }

        // Also sync to last day departure details if exists
        const lastIdx = updatedDays.length - 1;
        if (depSector && updatedDays[lastIdx]) {
          const lastDay = { ...updatedDays[lastIdx] };
          const transitT = depSector.transitType || 'flight';
          const pointForTransit = (transit?: string) =>
            transit === 'bus' ? 'Bus Terminal' : transit === 'train' ? 'Railway Station' : 'Airport';
          lastDay.departureDetails = {
            enabled: Boolean(lastDay.departureDetails?.enabled),
            transitType: transitT,
            point: pointForTransit(transitT),
            flightOrTrainNumber: `${depSector.airline || ''} ${depSector.flightNumber || ''}`.trim(),
            departureTime: depSector.departureTime || '',
            dropLocation: depSector.departureCity || ''
          };
          updatedDays[lastIdx] = lastDay;
        }
      } else {
        // Remove outbound flight sector
        flights = flights.filter(f => f.type !== 'departure');
      }

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...current,
          outboundBookedByUs: enabled,
          flights
        }
      };
    });
  };

  const handleToggleFlightsBookedByUs = (enabled: boolean) => {
    handleToggleBookedByUs('flights', enabled);
  };

  const getArrivalFlightNumberForSync = (fl: BookedFlightInfo): string => {
    if (fl.transitType === 'flight' || !fl.transitType) {
      if (fl.isConnecting && fl.connectingLegs && fl.connectingLegs.length > 0) {
        const lastLeg = fl.connectingLegs[fl.connectingLegs.length - 1];
        if (lastLeg.flightNumber?.trim()) {
          return `${lastLeg.airline || fl.airline || ''} ${lastLeg.flightNumber}`.trim();
        }
      }
    }
    return `${fl.airline || ''} ${fl.flightNumber || ''}`.trim();
  };

  const syncFlightSectorToDays = (
    days: ItineraryDay[],
    targetFlight: BookedFlightInfo,
    includeHotels?: boolean
  ): ItineraryDay[] => {
    const updatedDays = [...days];
    const pointForTransit = (transit?: string) =>
      transit === 'bus' ? 'Bus Terminal' : transit === 'train' ? 'Railway Station' : 'Airport';

    if (targetFlight.type === 'departure' && updatedDays.length > 0) {
      const depDayIdx = updatedDays.findIndex(d => d.departureDetails?.enabled);
      const targetIdx = depDayIdx !== -1 ? depDayIdx : updatedDays.length - 1;
      const lastDay = { ...updatedDays[targetIdx] };
      const transitT = targetFlight.transitType || 'flight';
      const currentDep = lastDay.departureDetails || { enabled: false, point: pointForTransit(transitT), transitType: transitT };
      const flightNumStr = `${targetFlight.airline || ''} ${targetFlight.flightNumber || ''}`.trim();
      lastDay.departureDetails = {
        ...currentDep,
        enabled: currentDep.enabled ?? false,
        transitType: transitT,
        point: currentDep.point || pointForTransit(transitT),
        flightOrTrainNumber: flightNumStr || currentDep.flightOrTrainNumber || '',
        departureTime: targetFlight.departureTime || currentDep.departureTime || '',
        dropLocation: targetFlight.departureCity || currentDep.dropLocation || ''
      };
      if (lastDay.departureDetails.enabled) {
        delete lastDay.hotel;
        delete lastDay.hotelTiers;
      }
      const syncedDesc = syncDepartureDescription(lastDay.description || '', lastDay, targetIdx, updatedDays.length, includeHotels);
      lastDay.description = ensureOvernightStayText(syncedDesc, lastDay);
      updatedDays[targetIdx] = lastDay;
    } else if (targetFlight.type === 'arrival' && updatedDays.length > 0) {
      const day1 = { ...updatedDays[0] };
      const transitT = targetFlight.transitType || 'flight';
      const currentArr = day1.arrivalDetails || { enabled: true, point: pointForTransit(transitT), transitType: transitT };
      const flightNumStr = getArrivalFlightNumberForSync(targetFlight);
      day1.arrivalDetails = {
        ...currentArr,
        enabled: currentArr.enabled ?? true,
        transitType: transitT,
        point: currentArr.point || pointForTransit(transitT),
        flightOrTrainNumber: flightNumStr || currentArr.flightOrTrainNumber || '',
        arrivalTime: targetFlight.arrivalTime || currentArr.arrivalTime || '',
        pickupLocation: targetFlight.arrivalCity || currentArr.pickupLocation || ''
      };
      const syncedDesc = syncArrivalDescription(day1.description || '', day1, 0, updatedDays.length, includeHotels);
      day1.description = ensureOvernightStayText(syncedDesc, day1);
      updatedDays[0] = day1;
    }
    return updatedDays;
  };

  const handleUpdateFlightSector = (flightId: string, field: keyof BookedFlightInfo, value: any) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      const updatedFlights = prev.flightBookings.flights.map(fl => {
        if (fl.id === flightId) {
          const updated = { ...fl, [field]: value };
          if (field === 'transitType') {
            const tt = value as 'flight' | 'train' | 'bus';
            if (tt !== 'flight') {
              updated.isConnecting = false;
              updated.connectingLegs = undefined;
            }
            if (tt === 'train') {
              if (!updated.airline || /^(indigo|air\s*india|vistara|spicejet|akasa|zingbus)/i.test(updated.airline)) updated.airline = 'Vande Bharat Express';
              if (!updated.flightNumber || /^(6e|ai|uk|sg|dl-)/i.test(updated.flightNumber)) updated.flightNumber = '20171';
              if (updated.arrivalCity) updated.arrivalCity = updated.arrivalCity.replace(/\(Airport\)|ISBT/gi, 'Railway Station');
              if (updated.departureCity) updated.departureCity = updated.departureCity.replace(/\(Airport\)|ISBT/gi, 'Railway Station');
            } else if (tt === 'bus') {
              if (!updated.airline || /^(indigo|air\s*india|vistara|spicejet|akasa|shatabdi|vande)/i.test(updated.airline)) updated.airline = 'Zingbus Premium';
              if (!updated.flightNumber || /^(6e|ai|uk|sg|12002|20171)/i.test(updated.flightNumber)) updated.flightNumber = 'DL-01-A-1234';
              if (updated.arrivalCity) updated.arrivalCity = updated.arrivalCity.replace(/\(Airport\)|Railway Station/gi, 'ISBT Terminal');
              if (updated.departureCity) updated.departureCity = updated.departureCity.replace(/\(Airport\)|Railway Station/gi, 'ISBT Terminal');
            } else if (tt === 'flight') {
              if (!updated.airline || /^(shatabdi|vande|zingbus|intrcity)/i.test(updated.airline)) updated.airline = 'IndiGo';
              if (!updated.flightNumber || /^(12002|20171|dl-)/i.test(updated.flightNumber)) updated.flightNumber = '6E-204';
              if (updated.arrivalCity) updated.arrivalCity = updated.arrivalCity.replace(/Railway Station|ISBT Terminal/gi, '(Airport)');
              if (updated.departureCity) updated.departureCity = updated.departureCity.replace(/Railway Station|ISBT Terminal/gi, '(Airport)');
            }
          }
          return updated;
        }
        return fl;
      });

      const targetFlight = updatedFlights.find(fl => fl.id === flightId);
      const updatedDays = targetFlight
        ? syncFlightSectorToDays(prev.days, targetFlight, prev.includeHotels)
        : prev.days;

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...prev.flightBookings,
          flights: updatedFlights
        }
      };
    });
  };

  const handleToggleConnectingFlight = (flightId: string, enabled: boolean) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      const updatedFlights = prev.flightBookings.flights.map(fl => {
        if (fl.id !== flightId) return fl;
        if (enabled) {
          const existingLegs = fl.connectingLegs && fl.connectingLegs.length > 0
            ? fl.connectingLegs
            : [{
                id: 'leg-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
                layoverCity: '',
                layoverDuration: '',
                previousArrivalTime: '',
                airline: fl.airline || '',
                flightNumber: '',
                pnr: '',
                departureTime: ''
              }];
          return {
            ...fl,
            isConnecting: true,
            connectingLegs: existingLegs
          };
        }
        return {
          ...fl,
          isConnecting: false,
          connectingLegs: undefined
        };
      });

      const targetFlight = updatedFlights.find(fl => fl.id === flightId);
      const updatedDays = targetFlight
        ? syncFlightSectorToDays(prev.days, targetFlight, prev.includeHotels)
        : prev.days;

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...prev.flightBookings,
          flights: updatedFlights
        }
      };
    });
  };

  const handleUpdateConnectingLeg = (
    flightId: string,
    legId: string,
    field: keyof ConnectingFlightLeg,
    value: string
  ) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      const updatedFlights = prev.flightBookings.flights.map(fl => {
        if (fl.id !== flightId) return fl;
        const legs = (fl.connectingLegs || []).map(leg =>
          leg.id === legId ? { ...leg, [field]: value } : leg
        );
        return { ...fl, connectingLegs: legs };
      });

      const targetFlight = updatedFlights.find(fl => fl.id === flightId);
      const updatedDays = targetFlight
        ? syncFlightSectorToDays(prev.days, targetFlight, prev.includeHotels)
        : prev.days;

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...prev.flightBookings,
          flights: updatedFlights
        }
      };
    });
  };

  const handleAddConnectingLeg = (flightId: string) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      const updatedFlights = prev.flightBookings.flights.map(fl => {
        if (fl.id !== flightId) return fl;
        const legs = [...(fl.connectingLegs || [])];
        legs.push({
          id: 'leg-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
          layoverCity: '',
          layoverDuration: '',
          previousArrivalTime: '',
          airline: fl.airline || '',
          flightNumber: '',
          pnr: '',
          departureTime: ''
        });
        return { ...fl, isConnecting: true, connectingLegs: legs };
      });

      return {
        ...prev,
        flightBookings: {
          ...prev.flightBookings,
          flights: updatedFlights
        }
      };
    });
  };

  const handleRemoveConnectingLeg = (flightId: string, legId: string) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      const updatedFlights = prev.flightBookings.flights.map(fl => {
        if (fl.id !== flightId) return fl;
        const remaining = (fl.connectingLegs || []).filter(leg => leg.id !== legId);
        if (remaining.length === 0) {
          return { ...fl, isConnecting: false, connectingLegs: undefined };
        }
        return { ...fl, connectingLegs: remaining };
      });

      const targetFlight = updatedFlights.find(fl => fl.id === flightId);
      const updatedDays = targetFlight
        ? syncFlightSectorToDays(prev.days, targetFlight, prev.includeHotels)
        : prev.days;

      return {
        ...prev,
        days: updatedDays,
        flightBookings: {
          ...prev.flightBookings,
          flights: updatedFlights
        }
      };
    });
  };

  const handleAddFlightSector = (mode: 'flight' | 'train' | 'bus' = 'flight') => {
    setItinerary(prev => {
      const current = prev.flightBookings || {
        flightsBookedByUs: mode === 'flight',
        railwayBookedByUs: mode === 'train',
        busBookedByUs: mode === 'bus',
        flights: []
      };
      const defaultCarrier = mode === 'bus' ? 'Zingbus Premium' : mode === 'train' ? 'Vande Bharat Express' : 'IndiGo';
      const defaultSectorTitle = mode === 'bus' ? 'Inter-City Coach Sector' : mode === 'train' ? 'Train Sector' : 'Domestic / Internal Flight Sector';
      const defaultClass = mode === 'bus' ? 'AC Multi-Axle Sleeper' : mode === 'train' ? 'Executive Chair Car (EC)' : 'Economy';
      const newSector: BookedFlightInfo = {
        id: 'fl-' + Date.now(),
        type: 'intercity',
        transitType: mode,
        sectorTitle: defaultSectorTitle,
        airline: defaultCarrier,
        flightNumber: '',
        departureCity: '',
        departureTime: '',
        arrivalCity: '',
        arrivalTime: '',
        pnr: '',
        cabinClass: defaultClass,
        baggage: mode === 'flight' ? '15 Kg Check-in + 7 Kg Cabin' : 'Luggage Included'
      };
      return {
        ...prev,
        flightBookings: {
          ...current,
          flights: [...current.flights, newSector]
        }
      };
    });
  };

  const handleRemoveFlightSector = (flightId: string) => {
    setItinerary(prev => {
      if (!prev.flightBookings) return prev;
      return {
        ...prev,
        flightBookings: {
          ...prev.flightBookings,
          flights: prev.flightBookings.flights.filter(fl => fl.id !== flightId)
        }
      };
    });
  };

  // One-click sync flight / transit arrival & departure to Day 1 and Final Day
  const handleSyncFlightsToDays = () => {
    if (!itinerary.flightBookings?.flights || itinerary.flightBookings.flights.length === 0) return;
    const arrFlight = itinerary.flightBookings.flights.find(f => f.type === 'arrival');
    const depFlight = itinerary.flightBookings.flights.find(f => f.type === 'departure');

    const pointForTransit = (transit?: string) =>
      transit === 'bus' ? 'Bus Terminal' : transit === 'train' ? 'Railway Station' : 'Airport';

    const updatedDays = [...itinerary.days];
    if (arrFlight && updatedDays.length > 0) {
      const day1 = { ...updatedDays[0] };
      const transitT = arrFlight.transitType || 'flight';
      day1.arrivalDetails = {
        enabled: true,
        transitType: transitT,
        point: pointForTransit(transitT),
        flightOrTrainNumber: getArrivalFlightNumberForSync(arrFlight),
        arrivalTime: arrFlight.arrivalTime || '',
        pickupLocation: arrFlight.arrivalCity || '',
        includeHotelCheckIn: day1.arrivalDetails?.includeHotelCheckIn ?? true,
        checkInTiming: day1.arrivalDetails?.checkInTiming || 'before_sightseeing'
      };
      const syncedDesc = syncArrivalDescription(day1.description || '', day1, 0, itinerary.days.length, itinerary.includeHotels);
      day1.description = ensureOvernightStayText(syncedDesc, day1);
      updatedDays[0] = day1;
    }

    if (depFlight && updatedDays.length > 0) {
      const lastIdx = updatedDays.length - 1;
      const lastDay = { ...updatedDays[lastIdx] };
      const wasEnabled = Boolean(lastDay.departureDetails?.enabled);
      const transitT = depFlight.transitType || 'flight';
      lastDay.departureDetails = {
        enabled: wasEnabled,
        transitType: transitT,
        point: pointForTransit(transitT),
        flightOrTrainNumber: `${depFlight.airline || ''} ${depFlight.flightNumber || ''}`.trim(),
        departureTime: depFlight.departureTime || '',
        dropLocation: depFlight.departureCity || ''
      };
      if (wasEnabled) {
        delete lastDay.hotel;
        delete lastDay.hotelTiers;
      }
      const syncedDesc = syncDepartureDescription(lastDay.description || '', lastDay, lastIdx, itinerary.days.length, itinerary.includeHotels);
      lastDay.description = ensureOvernightStayText(syncedDesc, lastDay);
      updatedDays[lastIdx] = lastDay;
    }

    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  // Toggle Attraction selection in Day
  const handleToggleAttractionInDay = (dayIndex: number, attraction: Attraction) => {
    const day = itinerary.days[dayIndex];
    const exists = day.attractionIds.includes(attraction.id);

    let updatedIds: string[];
    let updatedNames: string[];
    let updatedImages = [...day.images];

    if (exists) {
      updatedIds = day.attractionIds.filter(id => id !== attraction.id);
      if (attraction.image) {
        updatedImages = updatedImages.filter(img => img !== attraction.image);
      }
    } else {
      updatedIds = [...day.attractionIds, attraction.id];
      if (attraction.image && !updatedImages.includes(attraction.image)) {
        updatedImages.push(attraction.image);
      }
    }

    updatedNames = updatedIds
      .map(id => localAttractions.find(a => a.id === id)?.name || id)
      .filter(Boolean);

    const updatedDescriptions = { ...(day.attractionDescriptions || {}) };
    if (exists) {
      delete updatedDescriptions[attraction.id];
      delete updatedDescriptions[attraction.name];
    } else {
      const desc = attraction.detailedDescription || attraction.shortDescription;
      if (desc) {
        updatedDescriptions[attraction.id] = desc;
        updatedDescriptions[attraction.name] = desc;
      }
    }

    const updatedDays = [...itinerary.days];
    const updatedDay: ItineraryDay = {
      ...day,
      attractionIds: updatedIds,
      attractionNames: updatedNames,
      attractionDescriptions: updatedDescriptions,
      images: updatedImages
    };

    // Auto-update description with the selected attractions
    updatedDay.description = generateAutoDayDescription(updatedDay, dayIndex, itinerary.days.length, itinerary.includeHotels);

    updatedDays[dayIndex] = updatedDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  // Multi-City Management in Day
  const handleToggleMultiCity = (dayIndex: number, enabled: boolean) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    targetDay.isMultiCity = enabled;

    if (enabled) {
      if (!targetDay.cities || targetDay.cities.length === 0) {
        const isDepDay = Boolean(targetDay.departureDetails?.enabled);
        const city1Name = targetDay.destination || 'Delhi';
        
        let city2Name: string;
        if (isDepDay) {
          const returnFlight = itinerary.flightBookings?.flights?.find(f => f.type === 'departure');
          const flightCity = returnFlight?.departureCity;
          const depDropCity = targetDay.departureDetails?.dropLocation;
          const tourStartCity = itinerary.days[0]?.destination;

          if (flightCity && flightCity.toLowerCase() !== city1Name.toLowerCase()) {
            city2Name = flightCity;
          } else if (depDropCity && !depDropCity.toLowerCase().includes(city1Name.toLowerCase())) {
            const matchingDest = localDestinations.find(d => depDropCity.toLowerCase().includes(d.name.toLowerCase()));
            city2Name = matchingDest ? matchingDest.name : depDropCity;
          } else if (tourStartCity && tourStartCity.toLowerCase() !== city1Name.toLowerCase()) {
            city2Name = tourStartCity;
          } else {
            const altDest = localDestinations.find(d => d.name.toLowerCase() !== city1Name.toLowerCase());
            city2Name = altDest ? altDest.name : (city1Name === 'Delhi' ? 'Jaipur' : 'Delhi');
          }
        } else {
          city2Name = targetDay.overnightLocation && targetDay.overnightLocation !== city1Name
            ? targetDay.overnightLocation
            : (localDestinations.find(d => d.name.toLowerCase() !== city1Name.toLowerCase())?.name || (city1Name === 'Delhi' ? 'Agra' : 'Delhi'));
        }
        
        const routeKey = `${city1Name.toLowerCase()}-${city2Name.toLowerCase()}`.replace(/\s+/g, '-');
        const routeData = INTERCITY_ROUTES[routeKey] || { distanceKm: 40, driveTime: '1 Hour', routeVia: 'Highway' };

        targetDay.cities = [
          {
            id: 'c-' + Date.now() + '-1',
            destination: city1Name,
            attractionIds: [...targetDay.attractionIds],
            attractionNames: [...targetDay.attractionNames],
            checkOut: true,
            checkIn: false,
            driveToNext: {
              toCity: city2Name,
              distanceKm: routeData.distanceKm,
              driveTime: routeData.driveTime,
              routeVia: routeData.routeVia
            }
          },
          {
            id: 'c-' + Date.now() + '-2',
            destination: city2Name,
            attractionIds: [],
            attractionNames: [],
            checkOut: false,
            checkIn: !isDepDay
          }
        ];
        targetDay.overnightLocation = city2Name;
      }
    }

    targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);
    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  const handleAddCityToDay = (dayIndex: number) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    const currentCities = [...(targetDay.cities || [])];
    const lastCity = currentCities[currentCities.length - 1];
    const newCityName = localDestinations.find(d => !currentCities.some(c => c.destination.toLowerCase() === d.name.toLowerCase()))?.name || 'Jaipur';

    if (lastCity) {
      const routeKey = `${lastCity.destination.toLowerCase()}-${newCityName.toLowerCase()}`.replace(/\s+/g, '-');
      const routeData = INTERCITY_ROUTES[routeKey] || { distanceKm: 180, driveTime: '3.5 Hours' };
      lastCity.driveToNext = {
        toCity: newCityName,
        distanceKm: routeData.distanceKm,
        driveTime: routeData.driveTime,
        routeVia: routeData.routeVia
      };
    }

    const isDepDay = Boolean(targetDay.departureDetails?.enabled);
    const matchingCityDest = destinations.find(d => 
      d.name.toLowerCase() === (newCityName || '').toLowerCase() || 
      d.id.toLowerCase() === (newCityName || '').toLowerCase()
    );

    currentCities.push({
      id: 'c-' + Date.now(),
      destination: newCityName,
      destinationDescription: matchingCityDest ? (matchingCityDest.shortDescription || matchingCityDest.detailedDescription) : undefined,
      attractionIds: [],
      attractionNames: [],
      checkOut: false,
      checkIn: !isDepDay
    });

    targetDay.cities = currentCities;
    targetDay.overnightLocation = newCityName;
    targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);

    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  const handleUpdateCityInDay = (dayIndex: number, cityIndex: number, fieldOrPatch: keyof CitySightseeing | Partial<CitySightseeing>, value?: any) => {
    setItinerary(prev => {
      const updatedDays = [...prev.days];
      const targetDay = { ...updatedDays[dayIndex] };
      const currentCities = [...(targetDay.cities || [])];
      const patch = typeof fieldOrPatch === 'string' ? { [fieldOrPatch]: value } : fieldOrPatch;
      const targetCity = { ...currentCities[cityIndex], ...patch };

      if ('destination' in patch && patch.destination) {
        const newDest = patch.destination;
        const matchingCityDest = destinations.find(d => 
          d.name.toLowerCase() === newDest.toLowerCase() || 
          d.id.toLowerCase() === newDest.toLowerCase()
        );
        if (matchingCityDest) {
          targetCity.destinationDescription = matchingCityDest.shortDescription || matchingCityDest.detailedDescription;
        }
        // Recalculate route if destination changed
        if (cityIndex > 0 && currentCities[cityIndex - 1]?.driveToNext) {
          const prevCity = currentCities[cityIndex - 1];
          const routeKey = `${prevCity.destination.toLowerCase()}-${newDest.toLowerCase()}`.replace(/\s+/g, '-');
          const routeData = INTERCITY_ROUTES[routeKey] || { distanceKm: 120, driveTime: '2.5 Hours' };
          prevCity.driveToNext = {
            toCity: newDest,
            distanceKm: routeData.distanceKm,
            driveTime: routeData.driveTime,
            routeVia: routeData.routeVia
          };
        }
        if (targetCity.driveToNext && currentCities[cityIndex + 1]) {
          const nextCity = currentCities[cityIndex + 1];
          const routeKey = `${newDest.toLowerCase()}-${nextCity.destination.toLowerCase()}`.replace(/\s+/g, '-');
          const routeData = INTERCITY_ROUTES[routeKey] || { distanceKm: 150, driveTime: '3 Hours' };
          targetCity.driveToNext = {
            toCity: nextCity.destination,
            distanceKm: routeData.distanceKm,
            driveTime: routeData.driveTime,
            routeVia: routeData.routeVia
          };
        }
      }

      currentCities[cityIndex] = targetCity;
      targetDay.cities = currentCities;

      // Keep overnightLocation synced with the final city in the multi-city array
      if (currentCities.length > 0) {
        targetDay.overnightLocation = currentCities[currentCities.length - 1].destination;
      }

      // Collect all attraction names & images across cities
      const allAttractionNames: string[] = [];
      currentCities.forEach(c => {
        if (c.attractionNames) allAttractionNames.push(...c.attractionNames);
      });
      targetDay.attractionNames = allAttractionNames;

      targetDay.description = generateAutoDayDescription(targetDay, dayIndex, updatedDays.length, prev.includeHotels);
      updatedDays[dayIndex] = targetDay;
      return { ...prev, days: updatedDays };
    });
  };

  const handleToggleCityAttraction = (dayIndex: number, cityIndex: number, attraction: Attraction) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    const currentCities = [...(targetDay.cities || [])];
    const targetCity = { ...currentCities[cityIndex] };

    const exists = targetCity.attractionIds.includes(attraction.id);
    if (exists) {
      targetCity.attractionIds = targetCity.attractionIds.filter(id => id !== attraction.id);
    } else {
      targetCity.attractionIds = [...targetCity.attractionIds, attraction.id];
    }
    targetCity.attractionNames = targetCity.attractionIds
      .map(id => localAttractions.find(a => a.id === id)?.name || id)
      .filter(Boolean);

    const updatedCityDescriptions = { ...(targetCity.attractionDescriptions || {}) };
    if (exists) {
      delete updatedCityDescriptions[attraction.id];
      delete updatedCityDescriptions[attraction.name];
    } else {
      const desc = attraction.detailedDescription || attraction.shortDescription;
      if (desc) {
        updatedCityDescriptions[attraction.id] = desc;
        updatedCityDescriptions[attraction.name] = desc;
      }
    }
    targetCity.attractionDescriptions = updatedCityDescriptions;

    currentCities[cityIndex] = targetCity;
    targetDay.cities = currentCities;

    // Collect all attraction names & images & descriptions
    const allAttractionNames: string[] = [];
    const allImages: string[] = [];
    const allAttractionDescriptions: Record<string, string> = { ...(targetDay.attractionDescriptions || {}) };

    currentCities.forEach(c => {
      if (c.attractionNames) allAttractionNames.push(...c.attractionNames);
      if (c.attractionDescriptions) Object.assign(allAttractionDescriptions, c.attractionDescriptions);
      c.attractionIds.forEach(id => {
        const att = localAttractions.find(a => a.id === id);
        if (att?.image && !allImages.includes(att.image)) allImages.push(att.image);
      });
    });
    targetDay.attractionNames = allAttractionNames;
    targetDay.attractionDescriptions = allAttractionDescriptions;
    targetDay.images = allImages.length > 0 ? allImages : targetDay.images;

    targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);
    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  const handleRemoveCityFromDay = (dayIndex: number, cityIndex: number) => {
    const updatedDays = [...itinerary.days];
    const targetDay = { ...updatedDays[dayIndex] };
    const currentCities = [...(targetDay.cities || [])];

    if (currentCities.length <= 1) {
      handleToggleMultiCity(dayIndex, false);
      return;
    }

    currentCities.splice(cityIndex, 1);
    // Link drives if needed
    if (cityIndex > 0 && currentCities[cityIndex]) {
      const prev = currentCities[cityIndex - 1];
      const next = currentCities[cityIndex];
      const routeKey = `${prev.destination.toLowerCase()}-${next.destination.toLowerCase()}`.replace(/\s+/g, '-');
      const routeData = INTERCITY_ROUTES[routeKey] || { distanceKm: 150, driveTime: '3 Hours' };
      prev.driveToNext = {
        toCity: next.destination,
        distanceKm: routeData.distanceKm,
        driveTime: routeData.driveTime,
        routeVia: routeData.routeVia
      };
    } else if (currentCities.length > 0) {
      delete currentCities[currentCities.length - 1].driveToNext;
    }

    targetDay.cities = currentCities;
    targetDay.overnightLocation = currentCities[currentCities.length - 1].destination;
    targetDay.description = generateAutoDayDescription(targetDay, dayIndex, itinerary.days.length, itinerary.includeHotels);

    updatedDays[dayIndex] = targetDay;
    setItinerary(prev => ({ ...prev, days: updatedDays }));
  };

  // Attraction Edit modal handler
  const handleOpenEditAttraction = (attraction: Attraction, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAttraction({ ...attraction });
    setIsEditAttractionOpen(true);
  };

  const handleSaveEditedAttraction = async () => {
    if (!editingAttraction || !editingAttraction.name) return;

    persistAttraction(editingAttraction);
    saveAttractionAsync(editingAttraction).then(() => syncFromCloudDatabase().catch(() => {})).catch(() => {});

    // Update local attractions
    const oldAttr = localAttractions.find(a => a.id === editingAttraction.id);
    const oldImage = oldAttr?.image;

    setLocalAttractions(prev => {
      const idx = prev.findIndex(a => a.id === editingAttraction.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = editingAttraction;
        return copy;
      }
      return [editingAttraction, ...prev];
    });

    // Also update any days that selected this attraction to reflect the updated name/image
    setItinerary(prev => {
      const updatedDays = prev.days.map((day, dIdx) => {
        if (!day.attractionIds?.includes(editingAttraction.id)) return day;
        const newNames = day.attractionIds.map(id => {
          if (id === editingAttraction.id) return editingAttraction.name;
          const a = localAttractions.find(att => att.id === id);
          return a?.name || id;
        });

        let updatedImages = [...(day.images || [])];
        if (editingAttraction.image) {
          if (oldImage && updatedImages.includes(oldImage)) {
            updatedImages = updatedImages.map(img => img === oldImage ? editingAttraction.image : img);
          } else if (!updatedImages.includes(editingAttraction.image)) {
            updatedImages.push(editingAttraction.image);
          }
        } else if (oldImage) {
          updatedImages = updatedImages.filter(img => img !== oldImage);
        }

        const updatedDay = { ...day, attractionNames: newNames, images: updatedImages };
        updatedDay.description = generateAutoDayDescription(updatedDay, dIdx, prev.days.length, prev.includeHotels);
        return updatedDay;
      });
      return { ...prev, days: updatedDays };
    });

    setIsEditAttractionOpen(false);
    setEditingAttraction(null);
  };

  // Destination Modal handlers
  const handleOpenAddDestination = (dayIndex?: number, cityIndex?: number) => {
    setDestModalState({
      isOpen: true,
      mode: 'add',
      name: '',
      state: 'Rajasthan',
      shortDescription: '',
      heroImage: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
      forDayIndex: dayIndex,
      forCityIndex: cityIndex
    });
  };

  const handleOpenEditCatalogueDestination = (destNameOrId: string, dayIndex?: number, cityIndex?: number) => {
    const existing = localDestinations.find(
      d => d.name.toLowerCase() === destNameOrId.toLowerCase() || d.id.toLowerCase() === destNameOrId.toLowerCase()
    );

    if (existing) {
      setDestModalState({
        isOpen: true,
        mode: 'edit',
        destId: existing.id,
        name: existing.name,
        state: existing.state,
        shortDescription: existing.shortDescription || '',
        heroImage: existing.heroImage || 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
        forDayIndex: dayIndex,
        forCityIndex: cityIndex
      });
    } else {
      // Not in list yet, treat as add
      setDestModalState({
        isOpen: true,
        mode: 'add',
        name: destNameOrId,
        state: 'Rajasthan',
        shortDescription: '',
        heroImage: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
        forDayIndex: dayIndex,
        forCityIndex: cityIndex
      });
    }
  };

  const handleMoveInclusion = (fromIndex: number, toIndex: number) => {
    const list = [...(Array.isArray(itinerary.inclusions) ? itinerary.inclusions : [])];
    if (toIndex < 0 || toIndex >= list.length) return;
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    setItinerary(prev => ({ ...prev, inclusions: list }));
  };

  const handleMoveExclusion = (fromIndex: number, toIndex: number) => {
    const list = [...(Array.isArray(itinerary.exclusions) ? itinerary.exclusions : [])];
    if (toIndex < 0 || toIndex >= list.length) return;
    const [moved] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, moved);
    setItinerary(prev => ({ ...prev, exclusions: list }));
  };

  const handleSaveDestinationModal = () => {
    if (!destModalState.name.trim()) return;
    const cleanName = destModalState.name.trim();

    if (destModalState.mode === 'edit' && destModalState.destId) {
      const existing = localDestinations.find(d => d.id === destModalState.destId);
      const updated: Destination = {
        id: destModalState.destId,
        name: cleanName,
        state: destModalState.state.trim() || existing?.state || 'India',
        shortDescription: destModalState.shortDescription.trim() || existing?.shortDescription || '',
        detailedDescription: destModalState.shortDescription.trim() || existing?.detailedDescription || '',
        recommendedDuration: existing?.recommendedDuration || '1-2 Days',
        heroImage: destModalState.heroImage.trim() || existing?.heroImage || 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
        gallery: existing?.gallery || []
      };

      persistDestination(updated);
      saveDestinationAsync(updated).then(() => syncFromCloudDatabase().catch(() => {})).catch(() => {});
      setLocalDestinations(prev => prev.map(d => d.id === updated.id ? updated : d));

      // Also update any days using the old destination name
      if (existing && existing.name.toLowerCase() !== cleanName.toLowerCase()) {
        const oldName = existing.name.toLowerCase();
        setItinerary(prev => {
          const updatedDays = prev.days.map((day, dIdx) => {
            let changed = false;
            let newDest = day.destination;
            let newOver = day.overnightLocation;
            if (day.destination.toLowerCase() === oldName) {
              newDest = cleanName;
              changed = true;
            }
            if (day.overnightLocation.toLowerCase() === oldName) {
              newOver = cleanName;
              changed = true;
            }
            let newCities = day.cities;
            if (day.isMultiCity && day.cities) {
              newCities = day.cities.map(c => {
                if (c.destination.toLowerCase() === oldName) {
                  changed = true;
                  return { ...c, destination: cleanName };
                }
                return c;
              });
            }
            if (!changed) return day;
            const updatedDay = { ...day, destination: newDest, overnightLocation: newOver, cities: newCities };
            updatedDay.description = generateAutoDayDescription(updatedDay, dIdx, prev.days.length, prev.includeHotels);
            return updatedDay;
          });
          return { ...prev, days: updatedDays };
        });
      }
    } else {
      const newDest: Destination = {
        id: `dest-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
        name: cleanName,
        state: destModalState.state.trim() || 'India',
        shortDescription: destModalState.shortDescription.trim() || `Popular travel destination in ${destModalState.state || 'India'}.`,
        detailedDescription: destModalState.shortDescription.trim() || `Explore the scenic beauty and attractions of ${cleanName}.`,
        recommendedDuration: '1-2 Days',
        heroImage: destModalState.heroImage.trim() || 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
        gallery: []
      };

      persistDestination(newDest);
      saveDestinationAsync(newDest).then(() => syncFromCloudDatabase().catch(() => {})).catch(() => {});
      setLocalDestinations(prev => [newDest, ...prev]);

      if (typeof destModalState.forDayIndex === 'number') {
        const dIdx = destModalState.forDayIndex;
        if (typeof destModalState.forCityIndex === 'number') {
          handleUpdateCityInDay(dIdx, destModalState.forCityIndex, 'destination', cleanName);
        } else {
          handleUpdateDayField(dIdx, 'destination', cleanName);
        }
      }
    }

    setDestModalState({
      isOpen: false,
      mode: 'add',
      name: '',
      state: 'Rajasthan',
      shortDescription: '',
      heroImage: ''
    });
  };

  // Add Custom Attraction handlers
  const handleOpenAddCustomAttraction = (dayIndex: number, destinationName: string, cityIndex?: number) => {
    setAddAttractionModalState({
      isOpen: true,
      forDayIndex: dayIndex,
      forCityIndex: cityIndex,
      destinationName: destinationName || 'Sightseeing',
      name: '',
      duration: '1-2 Hours',
      category: 'Sightseeing & Landmark',
      shortDescription: '',
      image: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
      unesco: false
    });
  };

  const handleSaveNewCustomAttraction = () => {
    if (!addAttractionModalState.name.trim()) return;
    const cleanName = addAttractionModalState.name.trim();
    const destName = addAttractionModalState.destinationName.trim() || 'Sightseeing';
    const destId = destName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const newAttr: Attraction = {
      id: `attr-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
      destinationId: destId,
      destinationName: destName,
      name: cleanName,
      duration: addAttractionModalState.duration.trim() || '1-2 Hours',
      category: addAttractionModalState.category.trim() || 'Sightseeing & Landmark',
      shortDescription: addAttractionModalState.shortDescription.trim() || `Popular attraction in ${destName}.`,
      detailedDescription: addAttractionModalState.shortDescription.trim() || `Visit ${cleanName} in ${destName}.`,
      image: addAttractionModalState.image.trim() || 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
      unesco: !!addAttractionModalState.unesco
    };

    persistAttraction(newAttr);
    saveAttractionAsync(newAttr).then(() => syncFromCloudDatabase().catch(() => {})).catch(() => {});
    setLocalAttractions(prev => [newAttr, ...prev]);

    // Automatically check into the day's attractions!
    const dayIndex = addAttractionModalState.forDayIndex;
    if (typeof addAttractionModalState.forCityIndex === 'number') {
      handleToggleCityAttraction(dayIndex, addAttractionModalState.forCityIndex, newAttr);
    } else {
      handleToggleAttractionInDay(dayIndex, newAttr);
    }

    setAddAttractionModalState({
      isOpen: false,
      forDayIndex: 0,
      destinationName: '',
      name: '',
      duration: '1-2 Hours',
      category: 'Sightseeing & Landmark',
      shortDescription: '',
      image: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&auto=format&fit=crop&q=60',
      unesco: false
    });
  };

  // AI Generator for Day Description
  const handleGenerateDayAi = async (dayIndex: number, style: string = 'professional') => {
    const day = itinerary.days[dayIndex];
    setAiLoadingDayId(day.id);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'day-description',
          destination: day.destination,
          attractions: day.attractionNames,
          style
        })
      });
      const data = await res.json();
      if (data.result) {
        handleUpdateDayField(dayIndex, 'description', data.result);
      }
    } catch (e) {
      console.error('AI generation error', e);
    } finally {
      setAiLoadingDayId(null);
    }
  };

  // Keyboard shortcut handler for Day Sightseeing Description:
  // - Enter on bullet line (• ...) inserts new • bullet
  // - Enter on sub-bullet line (  - ... or - ...) inserts matching sub-bullet
  // - Enter on empty bullet/sub-bullet clears/outdents it
  // - Tab indents bullet to sub-bullet (• ->   - )
  // - Shift+Tab outdents sub-bullet (  - -> • )
  // - Backspace on empty bullet/sub-bullet removes/outdents it
  const handleDescriptionKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    dayIndex: number
  ) => {
    const textarea = e.currentTarget;
    const { selectionStart, selectionEnd, value } = textarea;

    // Handle Tab and Shift+Tab for Indent / Outdent
    if (e.key === 'Tab') {
      e.preventDefault();
      const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
      const nextNewline = value.indexOf('\n', selectionStart);
      const lineEnd = nextNewline === -1 ? value.length : nextNewline;
      const currentLine = value.substring(lineStart, lineEnd);

      if (e.shiftKey) {
        // Shift+Tab: Outdent
        // Case 1: Indented sub-bullet '  - ' -> main bullet '• '
        if (/^\s{2,}[-*]\s*/.test(currentLine)) {
          const newLine = currentLine.replace(/^\s{2,}[-*]\s*/, '• ');
          const diff = newLine.length - currentLine.length;
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = Math.max(lineStart, selectionStart + diff);
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }
        // Case 2: Indented bullet '  • ' -> '• '
        if (/^\s{2,}•\s*/.test(currentLine)) {
          const newLine = currentLine.replace(/^\s{2,}•\s*/, '• ');
          const diff = newLine.length - currentLine.length;
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = Math.max(lineStart, selectionStart + diff);
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }
        // Case 3: Leading 2 spaces or tab
        if (/^(\t|\s{2})/.test(currentLine)) {
          const newLine = currentLine.replace(/^(\t|\s{2})/, '');
          const diff = newLine.length - currentLine.length;
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = Math.max(lineStart, selectionStart + diff);
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }
      } else {
        // Tab: Indent
        // Case 1: Main bullet '• ' -> indented sub-bullet '  - '
        if (/^•\s*/.test(currentLine)) {
          const newLine = currentLine.replace(/^•\s*/, '  - ');
          const diff = newLine.length - currentLine.length;
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = Math.max(lineStart, selectionStart + diff);
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }
        // Case 2: Unindented dash '- ' -> '  - '
        if (/^[-*]\s*/.test(currentLine)) {
          const newLine = currentLine.replace(/^[-*]\s*/, '  - ');
          const diff = newLine.length - currentLine.length;
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = Math.max(lineStart, selectionStart + diff);
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }
        // Case 3: Indent regular line with 2 spaces
        const newLine = '  ' + currentLine;
        const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
        const newCursor = selectionStart + 2;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }
    }

    // Handle Backspace on an empty bullet/sub-bullet prefix
    if (e.key === 'Backspace' && selectionStart === selectionEnd) {
      const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
      const nextNewline = value.indexOf('\n', selectionStart);
      const lineEnd = nextNewline === -1 ? value.length : nextNewline;
      const currentLine = value.substring(lineStart, lineEnd);
      const beforeCursorInLine = value.substring(lineStart, selectionStart);

      // Empty indented sub-bullet (e.g. '  - ') -> outdent to main bullet '• '
      const indentedEmptyMatch = currentLine.match(/^(\s{2,})[-*•]\s*$/);
      if (indentedEmptyMatch && beforeCursorInLine === currentLine) {
        e.preventDefault();
        const newLine = '• ';
        const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
        const newCursor = lineStart + newLine.length;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }

      // Empty main bullet (e.g. '• ') or unindented bullet ('- ') -> remove bullet completely (blank line)
      const emptyMainMatch = currentLine.match(/^[•\-*]\s*$/);
      if (emptyMainMatch && beforeCursorInLine === currentLine) {
        e.preventDefault();
        const newValue = value.substring(0, lineStart) + value.substring(lineEnd);
        const newCursor = lineStart;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }
    }

    // Handle Enter for bullet continuation
    if (e.key === 'Enter' && !e.shiftKey) {
      const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
      const nextNewline = value.indexOf('\n', selectionStart);
      const lineEnd = nextNewline === -1 ? value.length : nextNewline;
      const currentLine = value.substring(lineStart, lineEnd);
      const beforeCursorInLine = value.substring(lineStart, selectionStart);

      // 1. Check if current line is an indented sub-bullet: e.g. '  - ...', '    - ...', '  • ...'
      const indentedSubMatch = currentLine.match(/^(\s{2,})([•\-*])\s*/);
      if (indentedSubMatch) {
        const fullPrefix = indentedSubMatch[0];
        const indent = indentedSubMatch[1];
        const bulletChar = indentedSubMatch[2];
        const contentAfterPrefix = currentLine.substring(fullPrefix.length).trim();

        // If line is empty (just the prefix), pressing Enter outdents to main bullet '• '
        if (!contentAfterPrefix && beforeCursorInLine.length >= fullPrefix.length) {
          e.preventDefault();
          const newLine = '• ';
          const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
          const newCursor = lineStart + newLine.length;
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }

        // If line has content, continue sub-bullet on next line
        e.preventDefault();
        const nextPrefix = bulletChar === '•' ? `${indent}• ` : `${indent}- `;
        const insertText = '\n' + nextPrefix;
        const newValue = value.substring(0, selectionStart) + insertText + value.substring(selectionEnd);
        const newCursor = selectionStart + insertText.length;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }

      // 2. Check if current line is an unindented dash/star sub-bullet: e.g. '- ...' or '* ...'
      const unindentedDashMatch = currentLine.match(/^([-*])\s*/);
      if (unindentedDashMatch) {
        const fullPrefix = unindentedDashMatch[0];
        const contentAfterPrefix = currentLine.substring(fullPrefix.length).trim();

        // If empty, exit bullet mode (clear line)
        if (!contentAfterPrefix && beforeCursorInLine.length >= fullPrefix.length) {
          e.preventDefault();
          const newValue = value.substring(0, lineStart) + value.substring(lineEnd);
          const newCursor = lineStart;
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }

        // Continue matching sub-bullet '- '
        e.preventDefault();
        const insertText = '\n- ';
        const newValue = value.substring(0, selectionStart) + insertText + value.substring(selectionEnd);
        const newCursor = selectionStart + insertText.length;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }

      // 3. Check if current line is a main bullet: e.g. '• ...'
      const mainBulletMatch = currentLine.match(/^[•]\s*/);
      if (mainBulletMatch) {
        const fullPrefix = mainBulletMatch[0];
        const contentAfterPrefix = currentLine.substring(fullPrefix.length).trim();

        // If empty, exit bullet mode (clear line)
        if (!contentAfterPrefix && beforeCursorInLine.length >= fullPrefix.length) {
          e.preventDefault();
          const newValue = value.substring(0, lineStart) + value.substring(lineEnd);
          const newCursor = lineStart;
          textarea.value = newValue;
          textarea.selectionStart = textarea.selectionEnd = newCursor;
          handleUpdateDayField(dayIndex, 'description', newValue);
          requestAnimationFrame(() => {
            textarea.selectionStart = textarea.selectionEnd = newCursor;
          });
          return;
        }

        // Continue main bullet '• '
        e.preventDefault();
        const insertText = '\n• ';
        const newValue = value.substring(0, selectionStart) + insertText + value.substring(selectionEnd);
        const newCursor = selectionStart + insertText.length;
        textarea.value = newValue;
        textarea.selectionStart = textarea.selectionEnd = newCursor;
        handleUpdateDayField(dayIndex, 'description', newValue);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = newCursor;
        });
        return;
      }
    }
  };

  // Validate Step 1 Before Proceeding
  const validateAndProceed = (nextStep: number) => {
    setValidationError(null);
    if (activeStep === 1) {
      if (!itinerary.tourName.trim()) {
        setValidationError('Tour Proposal Name is required.');
        return;
      }
      // Client Name and Phone are optional
    }
    setActiveStep(nextStep);
  };

  // Helper to ensure itinerary has a smart, authentic cover image matching its destinations and sights
  const prepareItineraryForOutput = (itn: Itinerary): Itinerary => {
    const copy: Itinerary = { ...itn };
    const DEFAULT_TAJ_MAHAL = 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80';
    
    // Only auto-fill if user has left coverImage empty
    if (!copy.coverImage || !copy.coverImage.trim()) {
      let smartImg = '';
      for (const d of copy.days) {
        const attIds = [...(d.attractionIds || [])];
        if (d.isMultiCity && d.cities) {
          d.cities.forEach(c => {
            if (c.attractionIds) attIds.push(...c.attractionIds);
          });
        }
        for (const attId of attIds) {
          const match = localAttractions.find(a => a.id === attId || a.name.toLowerCase() === attId.toLowerCase());
          if (match?.image) {
            smartImg = match.image;
            break;
          }
        }
        if (smartImg) break;
      }

      // If none, check starting destination hero
      if (!smartImg) {
        const firstDest = copy.days[0]?.destination || (copy.days[0]?.cities && copy.days[0].cities[0]?.destination);
        if (firstDest) {
          const dest = localDestinations.find(d => d.name.toLowerCase() === firstDest.toLowerCase() || d.id.toLowerCase() === firstDest.toLowerCase());
          if (dest?.heroImage) {
            smartImg = dest.heroImage;
          }
        }
      }

      copy.coverImage = smartImg || DEFAULT_TAJ_MAHAL;
    }

    // Ensure inclusions and exclusions are clean arrays of non-empty strings
    if (Array.isArray(copy.exclusions)) {
      copy.exclusions = copy.exclusions.map(s => String(s || '').trim()).filter(Boolean);
    } else if (typeof copy.exclusions === 'string') {
      copy.exclusions = (copy.exclusions as string).split('\n').map(s => s.trim()).filter(Boolean);
    } else {
      copy.exclusions = [...(settings?.defaultExclusions || [])];
    }

    if (Array.isArray(copy.inclusions)) {
      copy.inclusions = copy.inclusions.map(s => String(s || '').trim()).filter(Boolean);
    } else if (typeof copy.inclusions === 'string') {
      copy.inclusions = (copy.inclusions as string).split('\n').map(s => s.trim()).filter(Boolean);
    } else {
      copy.inclusions = [...(settings?.defaultInclusions || [])];
    }

    // Ensure overnight stay text and hotel clearance according to business rules:
    // If departure is active on a day: disable/clear hotel & remove any overnight stay line
    // If departure is NOT active on a day: ensure "Overnight stay in [City Name]." is at the end
    copy.vehicleDisplay = copy.vehicleDisplay?.trim() || (copy.vehicleBrand === 'Vehicle Not Selected Yet' ? 'Vehicle Not Selected Yet' : `${copy.vehicleBrand} ${copy.vehicleModel || ''}`.trim());

    copy.days = copy.days.map((d) => {
      const isDeparture = Boolean(d.departureDetails?.enabled);
      const updatedDay = { ...d };
      if (isDeparture) {
        delete updatedDay.hotel;
        delete updatedDay.hotelTiers;
      }
      if (!copy.datesNotConfirmed && copy.startDate) {
        updatedDay.date = getDayDateISO(copy.startDate, d.dayNumber);
      }
      updatedDay.description = ensureOvernightStayText(updatedDay.description, updatedDay);
      return updatedDay;
    });

    // Sync active tier pricing if multi-tier is enabled
    if (copy.hotelTiersEnabled && copy.pricingTiers) {
      const activeKey = copy.selectedHotelTier === '3_star' ? 'threeStar' : copy.selectedHotelTier === '5_star' ? 'fiveStar' : 'fourStar';
      const activeTierData = copy.pricingTiers[activeKey];
      if (activeTierData?.totalCost) {
        copy.totalCost = activeTierData.totalCost;
        if (activeTierData.transportCost !== undefined) copy.transportRate = activeTierData.transportCost;
        if (activeTierData.accommodationCost !== undefined) copy.accommodationRate = activeTierData.accommodationCost;
        const payment = computePayment(copy.totalCost, copy.advancePaid);
        copy.pendingAmount = payment.pendingAmount;
        copy.paymentStatus = payment.paymentStatus;
      }
    }

    return copy;
  };

  const availableModels = itinerary.vehicleBrand === 'Vehicle Not Selected Yet'
    ? ['Pending Confirmation']
    : (vehicles.find(v => v.brand === itinerary.vehicleBrand)?.models || []);

  return (
    <div className="space-y-6 pb-20">
      {/* Centered AI Polish Loading Overlay */}
      {aiLoadingDayId && (
        <LoadingIndicator
          fullScreen
          size="lg"
          variant="dark"
          message="AI Polish in Progress"
          subtext="Google Gemini is generating an engaging day-by-day travel narrative..."
        />
      )}

      {/* Builder Header Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              {itinerary.referenceNumber}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs font-semibold text-slate-600">
              {itinerary.durationText}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
            {itinerary.tourName || 'New Itinerary'}
          </h1>
        </div>

        {/* Global Save Actions */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 sm:flex-none px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition text-center"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSaveDraft(prepareItineraryForOutput(itinerary))}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            onClick={() => onGeneratePreview(prepareItineraryForOutput(itinerary))}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 rounded-lg shadow-sm transition active:scale-95"
          >
            <Eye className="w-3.5 h-3.5 text-slate-950" />
            <span>Generate & Preview Proposal</span>
          </button>
        </div>
      </div>

      {/* Wizard Progress Tabs */}
      <div className="bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap gap-1 text-xs font-semibold">
        {[
          { num: 1, label: '1. Client & Dates' },
          { num: 2, label: '2. Pax, Vehicle & Flights' },
          { num: 3, label: '3. Day-by-Day Tour' },
          { num: 4, label: '4. Inclusions & Notes' },
          { num: 5, label: '5. Cover Image & Pricing' }
        ].map((tab) => (
          <button
            key={tab.num}
            onClick={() => validateAndProceed(tab.num)}
            className={`flex-1 min-w-[130px] sm:min-w-[140px] py-2 px-3 rounded-lg transition text-center whitespace-nowrap active:scale-95 ${
              activeStep === tab.num
                ? 'bg-[#151521] text-amber-300 font-bold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {validationError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 1: Client Coordinates & Travel Dates */}
      {/* ========================================================================= */}
      {activeStep === 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Step 1 — Client Coordinates & Travel Dates</h2>
            <p className="text-xs text-slate-500">Record lead guest details, tour naming, and confirmed or tentative trip dates.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Tour Title */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tour Package Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={itinerary.tourName}
                onChange={(e) => setItinerary(prev => ({ ...prev, tourName: e.target.value }))}
                placeholder="e.g. Golden Triangle Luxury Tour – Delhi, Agra & Jaipur"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
              />
            </div>

            {/* Client Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guest / Lead Passenger Name <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={itinerary.clientName}
                onChange={(e) => setItinerary(prev => ({ ...prev, clientName: e.target.value }))}
                placeholder="e.g. Mr. Rajesh Sharma"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {/* Client Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp / Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={itinerary.clientPhone}
                onChange={(e) => setItinerary(prev => ({ ...prev, clientPhone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
              />
            </div>

            {/* Client Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={itinerary.clientEmail || ''}
                onChange={(e) => setItinerary(prev => ({ ...prev, clientEmail: e.target.value }))}
                placeholder="client@example.com"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {/* Reference Number Override */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Itinerary Reference Number
              </label>
              <input
                type="text"
                value={itinerary.referenceNumber}
                onChange={(e) => setItinerary(prev => ({ ...prev, referenceNumber: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-800"
              />
            </div>

            {/* Travel Dates Section */}
            <div className="md:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  Travel Dates & Tour Duration
                </span>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itinerary.datesNotConfirmed}
                    onChange={(e) => handleDatesNotConfirmedChange(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    Dates not confirmed (Tentative)
                  </span>
                </label>
              </div>

              {itinerary.datesNotConfirmed ? (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                  <strong>Notice:</strong> Specific travel dates will be omitted from the client proposal and rendered as &quot;To Be Confirmed&quot;.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={itinerary.startDate || ''}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={itinerary.endDate || ''}
                      onChange={(e) => handleEndDateChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Calculated Duration
                    </label>
                    <input
                      type="text"
                      disabled
                      value={itinerary.durationText}
                      className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-800 cursor-not-allowed"
                    />
                  </div>
                </div>
              )}
            </div>

          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => validateAndProceed(2)}
              className="w-full sm:w-auto px-6 py-2.5 sm:py-2 text-xs font-semibold text-white bg-[#151521] hover:bg-[#26214F] rounded-lg shadow-sm transition text-center"
            >
              Proceed to Pax & Vehicle →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 2: Passengers & Vehicle Fleet */}
      {/* ========================================================================= */}
      {activeStep === 2 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Step 2 — Passengers & Vehicle Fleet Standard</h2>
            <p className="text-xs text-slate-500">Configure adult and child occupancy counts, specific child ages, and assign private chauffeur vehicles.</p>
          </div>

          {/* Pax Breakdown */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600" />
                Passenger Breakdown ({itinerary.paxSummary})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Adults (12+ Years)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleAdultsChange(num)}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition ${
                        itinerary.adults === num
                          ? 'bg-[#151521] text-white border-[#151521]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={itinerary.adults}
                    onChange={(e) => handleAdultsChange(parseInt(e.target.value) || 1)}
                    className="w-16 px-2 py-1 text-xs text-center border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Children (Under 12 Years)
                </label>
                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleChildrenCountChange(num)}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition ${
                        itinerary.children === num
                          ? 'bg-[#151521] text-white border-[#151521]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Individual Child Ages */}
            {itinerary.children > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Child Ages <span className="text-slate-400 font-normal text-[11px]">(Optional — select or leave unspecified)</span>:
                  </span>
                </div>
                <div className="flex flex-wrap gap-3">
                  {itinerary.childrenDetails.map((child, index) => (
                    <div key={child.id || index} className="flex items-center gap-1.5 bg-white p-1.5 px-3 rounded-lg border border-slate-200 text-xs shadow-2xs">
                      <span className="text-slate-500 font-medium">Child {index + 1}:</span>
                      <select
                        value={child.age || 0}
                        onChange={(e) => updateChildAge(index, parseInt(e.target.value) || 0)}
                        className="font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                      >
                        <option value={0}>Age not specified (Skip)</option>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((age) => (
                          <option key={age} value={age}>
                            {age} {age === 1 ? 'year' : 'years'}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Vehicle Database Selector */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Vehicle Selection & Fleet Category
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vehicle Brand <span className="text-rose-500">*</span>
                </label>
                <select
                  value={itinerary.vehicleBrand === 'Other' ? 'Others' : itinerary.vehicleBrand}
                  onChange={(e) => {
                    const newBrand = e.target.value;
                    if (newBrand === 'Vehicle Not Selected Yet') {
                      handleVehicleChange('Vehicle Not Selected Yet', 'Pending Confirmation', 'Other', undefined);
                      return;
                    }
                    if (newBrand === 'Others' || newBrand === 'Other') {
                      handleVehicleChange('Others', 'Custom', itinerary.vehicleCategory || 'MUV', itinerary.customVehicle, {
                        brand: itinerary.customVehicleBrand || '',
                        model: itinerary.customVehicleModel || '',
                        capacity: itinerary.customVehicleCapacity || ''
                      });
                      return;
                    }
                    const brandObj = vehicles.find(v => v.brand === newBrand);
                    const firstModel = brandObj && brandObj.models.length > 0 ? brandObj.models[0] : '';
                    const cat = brandObj ? brandObj.category : 'MUV';
                    handleVehicleChange(newBrand, firstModel, cat, undefined);
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  <option value="Vehicle Not Selected Yet">Vehicle Not Selected Yet</option>
                  {vehicles
                    .filter(v => v.brand !== 'Vehicle Not Selected Yet' && v.brand !== 'Other' && v.brand !== 'Others')
                    .map((v) => (
                      <option key={v.brand} value={v.brand}>
                        {v.brand}
                      </option>
                    ))}
                  <option value="Others">Others</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vehicle Model <span className="text-rose-500">*</span>
                </label>
                {itinerary.vehicleBrand === 'Vehicle Not Selected Yet' ? (
                  <select
                    disabled
                    value="Pending Confirmation"
                    className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed"
                  >
                    <option value="Pending Confirmation">To Be Decided / Pending</option>
                  </select>
                ) : itinerary.vehicleBrand === 'Others' || itinerary.vehicleBrand === 'Other' ? (
                  <div className="px-3 py-2 text-sm bg-amber-50 border border-amber-200 rounded-lg text-amber-900 font-semibold">
                    Custom Vehicle (Entered Below)
                  </div>
                ) : (
                  <select
                    value={itinerary.vehicleModel}
                    onChange={(e) => handleVehicleChange(itinerary.vehicleBrand, e.target.value, itinerary.vehicleCategory)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                {itinerary.vehicleBrand === 'Vehicle Not Selected Yet' ? (
                  <select
                    disabled
                    value="Other"
                    className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed"
                  >
                    <option value="Other">Pending Confirmation</option>
                  </select>
                ) : (
                  <select
                    value={itinerary.vehicleCategory}
                    onChange={(e) =>
                      handleVehicleChange(
                        itinerary.vehicleBrand,
                        itinerary.vehicleModel,
                        e.target.value,
                        itinerary.customVehicle,
                        {
                          brand: itinerary.customVehicleBrand,
                          model: itinerary.customVehicleModel,
                          capacity: itinerary.customVehicleCapacity
                        }
                      )
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {['Sedan', 'MUV', 'SUV', 'Luxury', 'Tempo Traveller', 'Coach/Bus', 'Other'].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {(itinerary.vehicleBrand === 'Others' || itinerary.vehicleBrand === 'Other') && (
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2.5">
                <div className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">
                  Custom Vehicle Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Brand / Make <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Toyota, Force, Mercedes"
                      value={itinerary.customVehicleBrand || ''}
                      onChange={(e) =>
                        handleVehicleChange('Others', 'Custom', itinerary.vehicleCategory, itinerary.customVehicle, {
                          brand: e.target.value,
                          model: itinerary.customVehicleModel || '',
                          capacity: itinerary.customVehicleCapacity || ''
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Vehicle Name / Model <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Crysta, Urbania, Tempo Traveller"
                      value={itinerary.customVehicleModel || ''}
                      onChange={(e) =>
                        handleVehicleChange('Others', 'Custom', itinerary.vehicleCategory, itinerary.customVehicle, {
                          brand: itinerary.customVehicleBrand || '',
                          model: e.target.value,
                          capacity: itinerary.customVehicleCapacity || ''
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Seating Capacity / Type (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., 12-Seater, Luxury Van"
                      value={itinerary.customVehicleCapacity || ''}
                      onChange={(e) =>
                        handleVehicleChange('Others', 'Custom', itinerary.vehicleCategory, itinerary.customVehicle, {
                          brand: itinerary.customVehicleBrand || '',
                          model: itinerary.customVehicleModel || '',
                          capacity: e.target.value
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brochure Vehicle Display Text
              </label>
              <input
                type="text"
                value={itinerary.vehicleDisplay}
                onChange={(e) => setItinerary(prev => ({ ...prev, vehicleDisplay: e.target.value }))}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              />
            </div>
          </div>

          {/* Hotel Accommodations Plan Toggle */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    Include Hotels
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Include hotel stay arrangements in this tour package proposal
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <div className="flex items-center gap-2.5">
                <span className={`text-xs font-bold ${itinerary.includeHotels === false ? 'text-slate-400' : 'text-indigo-600'}`}>
                  {itinerary.includeHotels === false ? 'Not Included' : 'Included'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={itinerary.includeHotels !== false}
                  onClick={() => setItinerary(prev => ({ ...prev, includeHotels: prev.includeHotels === false ? true : false }))}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                    itinerary.includeHotels !== false ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                  title="Toggle Include Hotels"
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      itinerary.includeHotels !== false ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {itinerary.includeHotels === false && (
              <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  <strong>Hotels Not Included:</strong> When set to &apos;Not Included&apos; (off), all hotel sections, room categories, and accommodation plan tables are automatically hidden across the entire generated itinerary.
                </span>
              </div>
            )}
          </div>

          {/* Transit Booking & Tickets Section (Arrival and Departure Details - Booked by Us) */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold flex-shrink-0">
                  <Plane className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    Arrival & Departure Logistics (Booked by Us)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Specify verified transit tickets, arrival & departure times, PNRs, and baggage if booked by your agency.
                  </p>
                </div>
              </div>

              {/* Selectable Options for Booked by Us (Inbound & Outbound Logistics) */}
              <div className="flex flex-wrap items-center gap-2">
                <label className={`inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold transition shadow-2xs ${
                  itinerary.flightBookings?.flightsBookedByUs 
                    ? 'bg-sky-50 border-sky-300 text-sky-950' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}>
                  <input
                    type="checkbox"
                    checked={!!itinerary.flightBookings?.flightsBookedByUs}
                    onChange={(e) => handleToggleBookedByUs('flights', e.target.checked)}
                    className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500"
                  />
                  <Plane className="w-3.5 h-3.5 text-sky-600" />
                  <span>Flights booked by us</span>
                </label>

                <label className={`inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold transition shadow-2xs ${
                  itinerary.flightBookings?.railwayBookedByUs 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}>
                  <input
                    type="checkbox"
                    checked={!!itinerary.flightBookings?.railwayBookedByUs}
                    onChange={(e) => handleToggleBookedByUs('railway', e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <Train className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Train booked by us</span>
                </label>

                <label className={`inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold transition shadow-2xs ${
                  itinerary.flightBookings?.busBookedByUs 
                    ? 'bg-amber-50 border-amber-300 text-amber-950' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}>
                  <input
                    type="checkbox"
                    checked={!!itinerary.flightBookings?.busBookedByUs}
                    onChange={(e) => handleToggleBookedByUs('bus', e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <Bus className="w-3.5 h-3.5 text-amber-600" />
                  <span>Bus booked by us</span>
                </label>

                <div className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:block" />

                {/* Outbound Logistics Toggle */}
                <label className={`inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold transition shadow-2xs ${
                  (itinerary.flightBookings?.outboundBookedByUs ?? Boolean(itinerary.flightBookings?.flights?.some(f => f.type === 'departure')))
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-950' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}>
                  <input
                    type="checkbox"
                    checked={itinerary.flightBookings?.outboundBookedByUs ?? Boolean(itinerary.flightBookings?.flights?.some(f => f.type === 'departure'))}
                    onChange={(e) => handleToggleOutbound(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Outbound booked by us</span>
                </label>
              </div>
            </div>

            {(itinerary.flightBookings?.flightsBookedByUs || itinerary.flightBookings?.railwayBookedByUs || itinerary.flightBookings?.busBookedByUs) ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Confirmed Travel Sectors ({itinerary.flightBookings.flights?.length || 0}):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSyncFlightsToDays}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-sky-800 bg-sky-100 hover:bg-sky-200 rounded-lg border border-sky-300 transition"
                      title="Sync arrival transit with Day 1 and return transit with Final Day"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sync to Day 1 & Final Day Schedule</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddFlightSector('flight')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-sky-950 bg-sky-200 hover:bg-sky-300 rounded-lg transition shadow-2xs"
                    >
                      <Plane className="w-3 h-3 text-sky-700" />
                      <span>+ Flight Sector</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddFlightSector('train')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-emerald-950 bg-emerald-200 hover:bg-emerald-300 rounded-lg transition shadow-2xs"
                    >
                      <Train className="w-3 h-3 text-emerald-700" />
                      <span>+ Train Sector</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddFlightSector('bus')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg transition shadow-2xs"
                    >
                      <Bus className="w-3 h-3 text-amber-700" />
                      <span>+ Bus Sector</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                {/* Outbound Travel Notice if not yet added */}
                {!itinerary.flightBookings.flights?.some(f => f.type === 'departure') && (
                  <div className="p-3 bg-indigo-50/70 rounded-xl border border-dashed border-indigo-300 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-indigo-950">
                      <ArrowRightLeft className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                      <span>Outbound / return travel details are currently not added. Tick &apos;Outbound booked by us&apos; to configure return flight, train, or bus.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleOutbound(true)}
                      className="px-3 py-1 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-2xs transition shrink-0"
                    >
                      + Add Outbound Sector
                    </button>
                  </div>
                )}

                  {itinerary.flightBookings.flights?.map((flight, fIdx) => {
                    const sectorMode = flight.transitType || 'flight';
                    const isConnectingFlight = sectorMode === 'flight' && Boolean(flight.isConnecting);
                    const connectingLegs = flight.connectingLegs || [];
                    return (
                      <div
                        key={flight.id || fIdx}
                        className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                            {/* Transit Mode Pill Toggle */}
                            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                              <button
                                type="button"
                                onClick={() => handleUpdateFlightSector(flight.id, 'transitType', 'flight')}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition ${
                                  sectorMode === 'flight' ? 'bg-white text-sky-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Plane className="w-3 h-3" />
                                <span>Flight</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateFlightSector(flight.id, 'transitType', 'train')}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition ${
                                  sectorMode === 'train' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Train className="w-3 h-3" />
                                <span>Train</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateFlightSector(flight.id, 'transitType', 'bus')}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition ${
                                  sectorMode === 'bus' ? 'bg-white text-amber-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Bus className="w-3 h-3" />
                                <span>Bus</span>
                              </button>
                            </div>

                            {/* Sector Type Selector (Inbound vs Outbound vs Inter-City) */}
                            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                              <button
                                type="button"
                                onClick={() => handleUpdateFlightSector(flight.id, 'type', 'arrival')}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                  flight.type === 'arrival'
                                    ? 'bg-indigo-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Inbound
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateFlightSector(flight.id, 'type', 'departure');
                                  setItinerary(prev => ({
                                    ...prev,
                                    flightBookings: prev.flightBookings ? { ...prev.flightBookings, outboundBookedByUs: true } : prev.flightBookings
                                  }));
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                  flight.type === 'departure'
                                    ? 'bg-sky-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Outbound
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateFlightSector(flight.id, 'type', 'intercity')}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                  flight.type === 'intercity'
                                    ? 'bg-purple-600 text-white shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Inter-City
                              </button>
                            </div>
                            <input
                              type="text"
                              value={flight.sectorTitle}
                              onChange={(e) => handleUpdateFlightSector(flight.id, 'sectorTitle', e.target.value)}
                              placeholder="Sector Title (e.g. Mumbai → Delhi)"
                              className="text-xs font-bold text-slate-900 border-b border-transparent hover:border-slate-300 focus:border-sky-500 focus:outline-none bg-transparent flex-1 min-w-[160px]"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            {sectorMode === 'flight' && (
                              <label
                                className={`inline-flex items-center gap-2 cursor-pointer px-2.5 py-1 rounded-lg border text-[11px] font-bold transition select-none shrink-0 ${
                                  isConnectingFlight
                                    ? 'bg-sky-50 border-sky-300 text-sky-900 shadow-2xs'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isConnectingFlight}
                                  onChange={(e) => handleToggleConnectingFlight(flight.id, e.target.checked)}
                                  className="sr-only"
                                />
                                <span
                                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                                    isConnectingFlight ? 'bg-sky-600' : 'bg-slate-300'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform shadow-xs ${
                                      isConnectingFlight ? 'translate-x-3.5' : 'translate-x-0.5'
                                    }`}
                                  />
                                </span>
                                <span>Connecting Flights</span>
                              </label>
                            )}

                            {itinerary.flightBookings!.flights.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveFlightSector(flight.id)}
                                className="text-slate-400 hover:text-rose-600 p-1"
                                title="Remove sector"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isConnectingFlight && (
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                              Leg 1 — Primary Flight
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              {connectingLegs.length} Stop{connectingLegs.length !== 1 ? 's' : ''} ({connectingLegs.length + 1} Legs)
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              {sectorMode === 'bus' ? 'Bus Operator / Service' : sectorMode === 'train' ? 'Train Name / Service' : 'Airline Partner'}
                            </label>
                            <input
                              type="text"
                              placeholder={sectorMode === 'bus' ? 'e.g. Zingbus Premium, Intrcity' : sectorMode === 'train' ? 'e.g. Vande Bharat, Shatabdi Express' : 'e.g. IndiGo, Air India, Vistara'}
                              value={flight.airline || ''}
                              onChange={(e) => handleUpdateFlightSector(flight.id, 'airline', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              {sectorMode === 'bus' ? 'Bus / Route Number' : sectorMode === 'train' ? 'Train Number' : 'Flight Number'}
                            </label>
                            <input
                              type="text"
                              placeholder={sectorMode === 'bus' ? 'e.g. DL-01-A-1234' : sectorMode === 'train' ? 'e.g. 20171 / 12002' : 'e.g. 6E-204 / AI-402'}
                              value={flight.flightNumber || ''}
                              onChange={(e) => handleUpdateFlightSector(flight.id, 'flightNumber', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono font-semibold"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              {sectorMode === 'bus' ? 'Booking / Ticket ID' : sectorMode === 'train' ? 'PNR Number' : 'PNR / Booking Reference'}
                            </label>
                            <input
                              type="text"
                              placeholder={sectorMode === 'bus' ? 'e.g. ZB-48201' : sectorMode === 'train' ? 'e.g. 284-8291034' : 'e.g. 6E-J982KL'}
                              value={flight.pnr || ''}
                              onChange={(e) => handleUpdateFlightSector(flight.id, 'pnr', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono text-slate-800"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              {sectorMode === 'bus' ? 'Bus Type & Luggage' : sectorMode === 'train' ? 'Coach Class & Berth' : 'Cabin & Baggage'}
                            </label>
                            <input
                              type="text"
                              placeholder={sectorMode === 'bus' ? 'e.g. AC Multi-Axle Sleeper' : sectorMode === 'train' ? 'e.g. Executive CC (EC) / 2AC' : 'e.g. 15 Kg Check-in + 7 Kg Cabin'}
                              value={flight.baggage || ''}
                              onChange={(e) => handleUpdateFlightSector(flight.id, 'baggage', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-slate-700"
                            />
                          </div>
                        </div>

                        {/* Origin & Arrival Schedule Grid (Direct OR Leg 1) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs">
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                              {sectorMode === 'bus'
                                ? '🚌 Departure Station / Boarding'
                                : sectorMode === 'train'
                                ? '🚆 Departure Railway Station'
                                : isConnectingFlight
                                ? '🛫 Leg 1 Departure (Origin)'
                                : '🛫 Departure Schedule'}
                            </span>
                            <div className="grid grid-cols-3 gap-1.5">
                              <div>
                                <input
                                  type="text"
                                  placeholder={sectorMode === 'bus' ? 'Departure City / Stand' : sectorMode === 'train' ? 'Departure Station' : 'Departure City / Airport'}
                                  value={flight.departureCity || ''}
                                  onChange={(e) => handleUpdateFlightSector(flight.id, 'departureCity', e.target.value)}
                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs"
                                />
                              </div>
                              <div>
                                <input
                                  type="text"
                                  placeholder="Time (07:15 AM)"
                                  value={flight.departureTime || ''}
                                  onChange={(e) => handleUpdateFlightSector(flight.id, 'departureTime', e.target.value)}
                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-800"
                                />
                              </div>
                              <div>
                                <input
                                  type="date"
                                  title="Departure Date"
                                  value={flight.departureDate || ''}
                                  onChange={(e) => handleUpdateFlightSector(flight.id, 'departureDate', e.target.value)}
                                  className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                                />
                              </div>
                            </div>
                          </div>

                          {!isConnectingFlight || connectingLegs.length === 0 ? (
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                {sectorMode === 'bus' ? '🚏 Arrival Station / Drop' : sectorMode === 'train' ? '🚆 Arrival Railway Station' : '🛬 Arrival Schedule'}
                              </span>
                              <div className="grid grid-cols-3 gap-1.5">
                                <div>
                                  <input
                                    type="text"
                                    placeholder={sectorMode === 'bus' ? 'Arrival City / Stand' : sectorMode === 'train' ? 'Arrival Station' : 'Arrival City / Airport'}
                                    value={flight.arrivalCity || ''}
                                    onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalCity', e.target.value)}
                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="text"
                                    placeholder="Time (09:30 AM)"
                                    value={flight.arrivalTime || ''}
                                    onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalTime', e.target.value)}
                                    className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-800"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="date"
                                    title="Arrival Date"
                                    value={flight.arrivalDate || ''}
                                    onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalDate', e.target.value)}
                                    className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider block">
                                🛬 Leg 1 Arrival (At Layover)
                              </span>
                              <div className="grid grid-cols-3 gap-1.5">
                                <div>
                                  <input
                                    type="text"
                                    placeholder="Layover City / Airport"
                                    value={connectingLegs[0].layoverCity || ''}
                                    onChange={(e) => handleUpdateConnectingLeg(flight.id, connectingLegs[0].id, 'layoverCity', e.target.value)}
                                    className="w-full px-2 py-1 bg-white border border-sky-200 rounded text-xs"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="text"
                                    placeholder="Time (08:15 AM)"
                                    value={connectingLegs[0].previousArrivalTime || ''}
                                    onChange={(e) => handleUpdateConnectingLeg(flight.id, connectingLegs[0].id, 'previousArrivalTime', e.target.value)}
                                    className="w-full px-2 py-1 bg-white border border-sky-200 rounded text-xs font-semibold text-slate-800"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="date"
                                    title="Leg 1 Arrival Date"
                                    value={connectingLegs[0].previousArrivalDate || ''}
                                    onChange={(e) => handleUpdateConnectingLeg(flight.id, connectingLegs[0].id, 'previousArrivalDate', e.target.value)}
                                    className="w-full px-1.5 py-1 bg-white border border-sky-200 rounded text-[11px] text-slate-700"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Connecting Flight Legs Section */}
                        {isConnectingFlight && connectingLegs.length > 0 && (
                          <div className="space-y-3 pt-1">
                            {connectingLegs.map((leg, legIdx) => {
                              const isFinalLeg = legIdx === connectingLegs.length - 1;
                              const nextLeg = !isFinalLeg ? connectingLegs[legIdx + 1] : null;
                              return (
                                <div key={leg.id} className="space-y-2.5">
                                  {/* Layover Connection Bar */}
                                  <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs">
                                    <div className="flex items-center gap-1.5 text-amber-900 font-bold text-[11px] shrink-0">
                                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Layover {connectingLegs.length > 1 ? `#${legIdx + 1}` : ''} Details:</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                                      <input
                                        type="text"
                                        placeholder="Layover City / Airport (e.g. Delhi DEL T3)"
                                        value={leg.layoverCity || ''}
                                        onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'layoverCity', e.target.value)}
                                        className="w-full px-2.5 py-1 bg-white border border-amber-200 rounded text-xs font-medium text-slate-800"
                                      />
                                      <input
                                        type="text"
                                        placeholder="Layover Duration (e.g. 2h 15m)"
                                        value={leg.layoverDuration || ''}
                                        onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'layoverDuration', e.target.value)}
                                        className="w-full px-2.5 py-1 bg-white border border-amber-200 rounded text-xs font-medium text-slate-800"
                                      />
                                    </div>
                                  </div>

                                  {/* Connecting Flight Leg Card */}
                                  <div className="p-3 rounded-xl bg-sky-50/50 border border-sky-200 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded">
                                        Leg {legIdx + 2} — Connecting Flight
                                      </span>
                                      {connectingLegs.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveConnectingLeg(flight.id, leg.id)}
                                          className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                                          title="Remove connecting leg"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Remove Leg</span>
                                        </button>
                                      )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                          Connecting Airline
                                        </label>
                                        <input
                                          type="text"
                                          placeholder="e.g. IndiGo, Air India"
                                          value={leg.airline || ''}
                                          onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'airline', e.target.value)}
                                          className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                          Connecting Flight No.
                                        </label>
                                        <input
                                          type="text"
                                          placeholder="e.g. 6E-512 / AI-445"
                                          value={leg.flightNumber || ''}
                                          onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'flightNumber', e.target.value)}
                                          className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none font-mono font-semibold"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                          Connecting PNR (Optional)
                                        </label>
                                        <input
                                          type="text"
                                          placeholder="Same as primary or enter PNR"
                                          value={leg.pnr || ''}
                                          onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'pnr', e.target.value)}
                                          className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none font-mono text-slate-800"
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 rounded-lg bg-white border border-sky-100 text-xs">
                                      <div className="space-y-1.5">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                          🛫 Onward Departure (From Layover)
                                        </span>
                                        <div className="grid grid-cols-3 gap-1.5">
                                          <div>
                                            <input
                                              type="text"
                                              placeholder="Layover City / Airport"
                                              value={leg.layoverCity || ''}
                                              onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'layoverCity', e.target.value)}
                                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                                            />
                                          </div>
                                          <div>
                                            <input
                                              type="text"
                                              placeholder="Time (10:30 AM)"
                                              value={leg.departureTime || ''}
                                              onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'departureTime', e.target.value)}
                                              className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-800"
                                            />
                                          </div>
                                          <div>
                                            <input
                                              type="date"
                                              title="Onward Departure Date"
                                              value={leg.departureDate || ''}
                                              onChange={(e) => handleUpdateConnectingLeg(flight.id, leg.id, 'departureDate', e.target.value)}
                                              className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                                            />
                                          </div>
                                        </div>
                                      </div>

                                      <div className="space-y-1.5">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                          {isFinalLeg ? '🛬 Final Destination Arrival' : '🛬 Arrival at Next Layover'}
                                        </span>
                                        {isFinalLeg ? (
                                          <div className="grid grid-cols-3 gap-1.5">
                                            <div>
                                              <input
                                                type="text"
                                                placeholder="Final Arrival City"
                                                value={flight.arrivalCity || ''}
                                                onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalCity', e.target.value)}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs"
                                              />
                                            </div>
                                            <div>
                                              <input
                                                type="text"
                                                placeholder="Time (12:15 PM)"
                                                value={flight.arrivalTime || ''}
                                                onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalTime', e.target.value)}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-800"
                                              />
                                            </div>
                                            <div>
                                              <input
                                                type="date"
                                                title="Final Arrival Date"
                                                value={flight.arrivalDate || ''}
                                                onChange={(e) => handleUpdateFlightSector(flight.id, 'arrivalDate', e.target.value)}
                                                className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                                              />
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="grid grid-cols-3 gap-1.5">
                                            <div>
                                              <input
                                                type="text"
                                                placeholder="Next Layover City"
                                                value={nextLeg?.layoverCity || ''}
                                                onChange={(e) => nextLeg && handleUpdateConnectingLeg(flight.id, nextLeg.id, 'layoverCity', e.target.value)}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs"
                                              />
                                            </div>
                                            <div>
                                              <input
                                                type="text"
                                                placeholder="Time"
                                                value={nextLeg?.previousArrivalTime || ''}
                                                onChange={(e) => nextLeg && handleUpdateConnectingLeg(flight.id, nextLeg.id, 'previousArrivalTime', e.target.value)}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-800"
                                              />
                                            </div>
                                            <div>
                                              <input
                                                type="date"
                                                title="Leg Arrival Date"
                                                value={nextLeg?.previousArrivalDate || ''}
                                                onChange={(e) => nextLeg && handleUpdateConnectingLeg(flight.id, nextLeg.id, 'previousArrivalDate', e.target.value)}
                                                className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px] text-slate-700"
                                              />
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleAddConnectingLeg(flight.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-sky-800 bg-sky-100 hover:bg-sky-200 rounded-lg border border-sky-200 transition"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Another Layover / Stop</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500">
                <span>Transit booking details are currently disabled. Select &apos;Flights booked by us&apos;, &apos;Railway booked by us&apos;, or &apos;Bus booked by us&apos; above to include verified travel tickets in the proposal and voucher.</span>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveStep(1)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition text-center"
            >
              ← Back to Client & Dates
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="w-full sm:w-auto px-6 py-2.5 sm:py-2 text-xs font-semibold text-white bg-[#151521] hover:bg-[#26214F] rounded-lg shadow-sm transition text-center"
            >
              Proceed to Day Builder →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 3: Daily Itinerary Builder */}
      {/* ========================================================================= */}
      {activeStep === 3 && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Step 3 — Visual Day-by-Day Tour Builder</h2>
              <p className="text-xs text-slate-500">
                Select destinations, tick monuments & activities, configure arrival & multi-city circuits, and watch narratives dynamically generate.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddDay}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Add Day {itinerary.days.length + 1}
            </button>
          </div>

          {/* Multi-Tiered & Flexible Hotel Package Configuration Header */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-200 flex items-center justify-center text-amber-700 flex-shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">Multi-Tiered & Flexible Hotel Packages</span>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      Flexible Tiers & Options
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Enable or disable specific star categories (3★, 4★, 5★) and switch between Multi-Tiered Packages or Category-Wise Hotel Options.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 self-start sm:self-auto">
                <input
                  type="checkbox"
                  checked={itinerary.hotelTiersEnabled ?? false}
                  onChange={(e) => handleToggleHotelTiers(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="text-xs font-semibold text-slate-800">
                  {itinerary.hotelTiersEnabled ? 'Active (Multi-Tier)' : 'Off (Single Hotel)'}
                </span>
              </label>
            </div>

            {/* Sub-controls when Hotel Tiers are enabled */}
            {itinerary.hotelTiersEnabled && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Configuration Mode: Multi-Tier vs Category-Wise */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Configuration Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSwitchHotelConfigMode('multi_tier')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold text-left transition border ${
                        (itinerary.hotelConfigMode || 'multi_tier') === 'multi_tier'
                          ? 'bg-[#151521] text-amber-300 border-[#151521] shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-amber-400" />
                        <span>Multi-Tier Packages</span>
                      </div>
                      <div className="text-[10px] font-normal text-slate-400 mt-0.5 line-clamp-1">
                        Fixed package rates across tiers
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchHotelConfigMode('category_wise')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold text-left transition border ${
                        itinerary.hotelConfigMode === 'category_wise'
                          ? 'bg-[#151521] text-amber-300 border-[#151521] shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>Category-Wise Options</span>
                      </div>
                      <div className="text-[10px] font-normal text-slate-400 mt-0.5 line-clamp-1">
                        Alternative choices per star category
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Star Category Toggles */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Enabled Star Categories
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {/* 3-Star Comfort */}
                    <button
                      type="button"
                      onClick={() => handleToggleHotelCategory('star3', !(itinerary.enabledHotelTiers?.star3 ?? true))}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between border ${
                        itinerary.enabledHotelTiers?.star3 !== false
                          ? 'bg-amber-50 text-amber-900 border-amber-300 shadow-2xs'
                          : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <Star className={`w-3 h-3 ${itinerary.enabledHotelTiers?.star3 !== false ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
                        3★ Comfort
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                        itinerary.enabledHotelTiers?.star3 !== false ? 'bg-amber-200/80 text-amber-950' : 'bg-slate-200 text-slate-500 no-underline'
                      }`}>
                        {itinerary.enabledHotelTiers?.star3 !== false ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    {/* 4-Star Deluxe */}
                    <button
                      type="button"
                      onClick={() => handleToggleHotelCategory('star4', !(itinerary.enabledHotelTiers?.star4 ?? true))}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between border ${
                        itinerary.enabledHotelTiers?.star4 !== false
                          ? 'bg-blue-50 text-blue-900 border-blue-300 shadow-2xs'
                          : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <Star className={`w-3 h-3 ${itinerary.enabledHotelTiers?.star4 !== false ? 'text-blue-500 fill-blue-500' : 'text-slate-400'}`} />
                        4★ Deluxe
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                        itinerary.enabledHotelTiers?.star4 !== false ? 'bg-blue-200/80 text-blue-950' : 'bg-slate-200 text-slate-500 no-underline'
                      }`}>
                        {itinerary.enabledHotelTiers?.star4 !== false ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    {/* 5-Star Luxury */}
                    <button
                      type="button"
                      onClick={() => handleToggleHotelCategory('star5', !(itinerary.enabledHotelTiers?.star5 ?? true))}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-between border ${
                        itinerary.enabledHotelTiers?.star5 !== false
                          ? 'bg-purple-50 text-purple-900 border-purple-300 shadow-2xs'
                          : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <Star className={`w-3 h-3 ${itinerary.enabledHotelTiers?.star5 !== false ? 'text-purple-500 fill-purple-500' : 'text-slate-400'}`} />
                        5★ Luxury
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                        itinerary.enabledHotelTiers?.star5 !== false ? 'bg-purple-200/80 text-purple-950' : 'bg-slate-200 text-slate-500 no-underline'
                      }`}>
                        {itinerary.enabledHotelTiers?.star5 !== false ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Category Option Slots Manager (Step 3 Header — Category-Wise Mode) */}
            {itinerary.hotelTiersEnabled && itinerary.hotelConfigMode === 'category_wise' && (() => {
              const enabledTiers = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
              const tiersToConfigure: Array<{
                tierKey: 'threeStar' | 'fourStar' | 'fiveStar';
                title: string;
                badgeClass: string;
                buttonClass: string;
              }> = [
                ...(enabledTiers.star3 !== false
                  ? [{ tierKey: 'threeStar' as const, title: '3★ Comfort Options', badgeClass: 'border-amber-200 bg-amber-50/60', buttonClass: 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300' }]
                  : []),
                ...(enabledTiers.star4 !== false
                  ? [{ tierKey: 'fourStar' as const, title: '4★ Deluxe Options', badgeClass: 'border-blue-200 bg-blue-50/60', buttonClass: 'bg-blue-100 hover:bg-blue-200 text-blue-900 border-blue-300' }]
                  : []),
                ...(enabledTiers.star5 !== false
                  ? [{ tierKey: 'fiveStar' as const, title: '5★ Luxury Options', badgeClass: 'border-purple-200 bg-purple-50/60', buttonClass: 'bg-purple-100 hover:bg-purple-200 text-purple-900 border-purple-300' }]
                  : []),
              ];

              if (tiersToConfigure.length === 0) return null;

              return (
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Category / Option Slots per Star Tier
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Define option slots (e.g., Option 1, Option 2, 4★ Standard) — assign hotels per day below and enter one package rate per option in Step 4.
                    </span>
                  </div>

                  <div className={`grid grid-cols-1 ${tiersToConfigure.length >= 2 ? 'md:grid-cols-2' : ''} ${tiersToConfigure.length === 3 ? 'xl:grid-cols-3' : ''} gap-3`}>
                    {tiersToConfigure.map(cfg => {
                      const { labels } = getTierOptionSlots(itinerary, cfg.tierKey);
                      return (
                        <div key={cfg.tierKey} className={`p-3 rounded-xl border ${cfg.badgeClass} space-y-2`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{cfg.title}</span>
                            <button
                              type="button"
                              onClick={() => handleAddTierCategorySlot(cfg.tierKey)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition ${cfg.buttonClass}`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Option</span>
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {labels.map((lbl, idx) => (
                              <div
                                key={idx}
                                className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 shadow-2xs"
                              >
                                <span className="text-[10px] font-black text-slate-400">#{idx + 1}</span>
                                <input
                                  type="text"
                                  value={lbl}
                                  onChange={(e) => handleRenameTierCategorySlot(cfg.tierKey, idx, e.target.value)}
                                  placeholder={`Option ${idx + 1}`}
                                  className="w-24 sm:w-28 text-[11px] font-bold text-slate-800 bg-transparent focus:outline-none"
                                />
                                {labels.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveTierCategorySlot(cfg.tierKey, idx)}
                                    className="text-slate-400 hover:text-rose-600 transition"
                                    title="Remove option slot"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Days List */}
          <div className="space-y-6">
            {itinerary.days.map((day, dayIndex) => {
              // Preloaded attractions matching the day's selected primary destination
              const matchingAttractions = localAttractions.filter(
                a => a.destinationName.toLowerCase() === day.destination.toLowerCase()
              );

              // Hotels matching the overnight location
              const matchingHotels = hotels.filter(
                h => h.city.toLowerCase() === day.overnightLocation.toLowerCase()
              );

              return (
                <div key={day.id} className="space-y-3">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    
                    {/* Day Card Header */}
                    <div className="p-3.5 sm:p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {/* Day Number Badge & Dynamic Date Pill */}
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#151521] text-amber-300 font-bold text-xs flex items-center justify-center whitespace-nowrap shadow-xs">
                            Day {day.dayNumber}
                          </span>
                          {!itinerary.datesNotConfirmed && itinerary.startDate ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/70 border border-amber-300/70 text-amber-950 font-bold text-xs whitespace-nowrap shadow-2xs">
                              <Calendar className="w-3.5 h-3.5 text-amber-700 flex-shrink-0" />
                              <span>{formatDayDate(itinerary.startDate, day.dayNumber)}</span>
                            </span>
                          ) : itinerary.datesNotConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-200/80 text-slate-600 font-semibold text-[11px] whitespace-nowrap">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              <span>Date TBD</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={day.title || getDayMainHeading(day)}
                              onChange={(e) => handleUpdateDayField(dayIndex, 'title', e.target.value)}
                              placeholder={getDayMainHeading(day)}
                              className="font-bold text-sm text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-amber-500 focus:outline-none w-full"
                            />
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                            {day.departureDetails?.enabled ? (
                              <span className="text-sky-700 font-semibold">
                                Drop-off: {day.departureDetails.point || 'Airport / Station'}
                                {day.departureDetails.flightOrTrainNumber ? ` (${day.departureDetails.flightOrTrainNumber})` : ''}
                                {day.departureDetails.departureTime ? ` at ${day.departureDetails.departureTime}` : ''}
                              </span>
                            ) : (
                              day.overnightLocation ? (
                                <>Overnight: <strong className="text-slate-700">{day.overnightLocation}</strong></>
                              ) : null
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Day Action Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveDay(dayIndex, 'up')}
                          disabled={dayIndex === 0}
                          title="Move Day Up"
                          className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveDay(dayIndex, 'down')}
                          disabled={dayIndex === itinerary.days.length - 1}
                          title="Move Day Down"
                          className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateDay(dayIndex)}
                          title="Duplicate Day"
                          className="p-1.5 rounded hover:bg-slate-200 text-slate-600 hover:text-blue-600 transition"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDay(dayIndex)}
                          title="Delete Day"
                          className="p-1.5 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Day Card Body */}
                    <div className="p-5 space-y-5">
                      
                      {/* Day 1 Arrival & Check-in Option */}
                      {dayIndex === 0 && (
                        <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                              {(() => {
                                const pt = day.arrivalDetails?.point;
                                if (pt === 'Hotel Pickup' || pt === 'City Center' || pt === 'Other') {
                                  return <MapPin className="w-4 h-4 text-indigo-600" />;
                                }
                                if ((day.arrivalDetails?.transitType || (pt === 'Railway Station' ? 'train' : 'flight')) === 'train') {
                                  return <Train className="w-4 h-4 text-indigo-600" />;
                                }
                                if ((day.arrivalDetails?.transitType || (pt === 'Bus Terminal' ? 'bus' : 'flight')) === 'bus') {
                                  return <Bus className="w-4 h-4 text-indigo-600" />;
                                }
                                return <Plane className="w-4 h-4 text-indigo-600" />;
                              })()}
                              Day 1 Guest Arrival & Check-in Logistics
                            </span>

                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={day.arrivalDetails?.enabled ?? true}
                                onChange={(e) => handleUpdateArrivalDetails(dayIndex, { enabled: e.target.checked })}
                                className="w-4 h-4 rounded text-indigo-600"
                              />
                              <span className="text-xs font-semibold text-indigo-900">
                                Include Arrival on Day 1
                              </span>
                            </label>
                          </div>

                          {(day.arrivalDetails?.enabled ?? true) && (() => {
                            const pt = day.arrivalDetails?.point || 'Airport';
                            const isTransfer = pt === 'Hotel Pickup' || pt === 'City Center' || pt === 'Other';

                            return (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2 text-xs">
                                {/* Logistics Mode Toggle — automatically hidden when Hotel Pick/Drop, City Center, or Other Location is selected */}
                                {!isTransfer && (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Logistics Mode
                                    </label>
                                    <div className="flex items-center rounded-lg bg-white border border-indigo-200 p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateArrivalDetails(dayIndex, {
                                            transitType: 'flight',
                                            point: 'Airport'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.arrivalDetails?.transitType || (day.arrivalDetails?.point === 'Railway Station' ? 'train' : day.arrivalDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'flight'
                                            ? 'bg-indigo-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Plane className="w-3.5 h-3.5" />
                                        <span>Flight</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateArrivalDetails(dayIndex, {
                                            transitType: 'train',
                                            point: 'Railway Station'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.arrivalDetails?.transitType || (day.arrivalDetails?.point === 'Railway Station' ? 'train' : day.arrivalDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'train'
                                            ? 'bg-indigo-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Train className="w-3.5 h-3.5" />
                                        <span>Train</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateArrivalDetails(dayIndex, {
                                            transitType: 'bus',
                                            point: 'Bus Terminal'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.arrivalDetails?.transitType || (day.arrivalDetails?.point === 'Railway Station' ? 'train' : day.arrivalDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'bus'
                                            ? 'bg-indigo-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Bus className="w-3.5 h-3.5" />
                                        <span>Bus</span>
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    {isTransfer ? 'Transfer Pick-up Point' : 'Arrival Point'}
                                  </label>
                                  <select
                                    value={day.arrivalDetails?.point || 'Airport'}
                                    onChange={(e) => {
                                      const val = e.target.value as any;
                                      const tt = val === 'Railway Station' ? 'train' : val === 'Bus Terminal' ? 'bus' : 'flight';
                                      handleUpdateArrivalDetails(dayIndex, { point: val, transitType: tt });
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg focus:outline-none"
                                  >
                                    <option value="Airport">Airport (Domestic / International)</option>
                                    <option value="Railway Station">Train Station</option>
                                    <option value="Bus Terminal">Bus Terminal</option>
                                    <option value="Hotel Pickup">Hotel Pick-up</option>
                                    <option value="City Center">City Center Pick-up</option>
                                    <option value="Other">Other Location Pick-up</option>
                                  </select>
                                </div>

                                {/* When Hotel Pickup, City Center, or Other Location is selected: show Pick-up Location and hide flight/railway inputs */}
                                {isTransfer ? (
                                  <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Pick-up Location / Landmark / Address
                                    </label>
                                    <input
                                      type="text"
                                      placeholder={
                                        pt === 'Hotel Pickup'
                                          ? 'e.g. Hotel Taj Palace, Chanakyapuri'
                                          : pt === 'City Center'
                                          ? 'e.g. Connaught Place Inner Circle'
                                          : 'e.g. Specific address or meeting point'
                                      }
                                      value={day.arrivalDetails?.pickupLocation || ''}
                                      onChange={(e) => handleUpdateArrivalDetails(dayIndex, { pickupLocation: e.target.value })}
                                      className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg focus:outline-none"
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      {(day.arrivalDetails?.transitType === 'bus' || day.arrivalDetails?.point === 'Bus Terminal')
                                        ? 'Bus Service & Registration / Route'
                                        : (day.arrivalDetails?.transitType || (day.arrivalDetails?.point === 'Railway Station' ? 'train' : 'flight')) === 'train'
                                        ? 'Train Number & Name / Station'
                                        : 'Flight Number & Terminal'}
                                    </label>
                                    <input
                                      type="text"
                                      placeholder={
                                        (day.arrivalDetails?.transitType === 'bus' || day.arrivalDetails?.point === 'Bus Terminal')
                                          ? 'e.g. Zingbus / ISBT Kashmere Gate'
                                          : (day.arrivalDetails?.transitType || (day.arrivalDetails?.point === 'Railway Station' ? 'train' : 'flight')) === 'train'
                                          ? 'e.g. 12002 Shatabdi Express / NDLS'
                                          : 'e.g. IndiGo 6E-204 / T3'
                                      }
                                      value={day.arrivalDetails?.flightOrTrainNumber || ''}
                                      onChange={(e) => handleUpdateArrivalDetails(dayIndex, { flightOrTrainNumber: e.target.value })}
                                      className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg focus:outline-none font-mono"
                                    />
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    {isTransfer ? 'Pick-up Time' : 'Arrival Time'}
                                  </label>
                                  <input
                                    type="text"
                                    placeholder={isTransfer ? 'e.g. 09:30 AM' : 'e.g. 09:30 AM'}
                                    value={day.arrivalDetails?.arrivalTime || ''}
                                    onChange={(e) => handleUpdateArrivalDetails(dayIndex, { arrivalTime: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg focus:outline-none"
                                  />
                                </div>

                                {/* Hotel Check-in Inclusion & Timing */}
                                <div className="col-span-1 sm:col-span-2 md:col-span-4 pt-3 border-t border-indigo-100 space-y-2">
                                <div className="flex items-center justify-between">
                                  <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-xs text-indigo-950">
                                    <input
                                      type="checkbox"
                                      checked={day.arrivalDetails?.includeHotelCheckIn !== false}
                                      onChange={(e) => handleUpdateArrivalDetails(dayIndex, { includeHotelCheckIn: e.target.checked })}
                                      className="w-4 h-4 rounded text-indigo-600"
                                    />
                                    <span>Include Hotel Check-in on Arrival Day</span>
                                  </label>
                                  <span className="text-[10px] text-indigo-700 bg-indigo-100/60 px-2 py-0.5 rounded font-medium">
                                    Integrated into Day 1 Sightseeing Narrative
                                  </span>
                                </div>

                                {day.arrivalDetails?.includeHotelCheckIn !== false && (
                                  <div className="flex flex-wrap items-center gap-4 text-xs text-indigo-900 pt-1 pl-6">
                                    <span className="font-semibold text-[11px] text-slate-600">Check-in Sequence:</span>
                                    
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={`checkin-timing-${day.id}`}
                                        checked={day.arrivalDetails?.checkInTiming !== 'after_sightseeing'}
                                        onChange={() => handleUpdateArrivalDetails(dayIndex, { includeHotelCheckIn: true, checkInTiming: 'before_sightseeing' })}
                                        className="w-3.5 h-3.5 text-indigo-600"
                                      />
                                      <span>Check-in & freshen up first, then start sightseeing</span>
                                    </label>

                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={`checkin-timing-${day.id}`}
                                        checked={day.arrivalDetails?.checkInTiming === 'after_sightseeing'}
                                        onChange={() => handleUpdateArrivalDetails(dayIndex, { includeHotelCheckIn: true, checkInTiming: 'after_sightseeing' })}
                                        className="w-3.5 h-3.5 text-indigo-600"
                                      />
                                      <span>Directly proceed for sightseeing, hotel check-in later</span>
                                    </label>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                        </div>
                      )}

                      {/* Final Day Guest Departure & Airport / Station Transfer Logistics */}
                      {dayIndex === itinerary.days.length - 1 && (
                        <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {(() => {
                                const pt = day.departureDetails?.point;
                                if (pt === 'Hotel Drop' || pt === 'City Center' || pt === 'Other') {
                                  return <MapPin className="w-4 h-4 text-sky-600" />;
                                }
                                if ((day.departureDetails?.transitType || (pt === 'Railway Station' ? 'train' : 'flight')) === 'train') {
                                  return <Train className="w-4 h-4 text-sky-600" />;
                                }
                                if ((day.departureDetails?.transitType || (pt === 'Bus Terminal' ? 'bus' : 'flight')) === 'bus') {
                                  return <Bus className="w-4 h-4 text-sky-600" />;
                                }
                                return <Plane className="w-4 h-4 text-sky-600" />;
                              })()}
                              <div>
                                <span className="text-xs font-bold text-sky-950 block">
                                  Day {day.dayNumber} Guest Departure Logistics
                                </span>
                                <span className="text-[10px] text-sky-700">
                                  {itinerary.flightBookings?.flightsBookedByUs ? 'Linked with Confirmed Return Flight' : 'Final day airport / train station departure drop'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {itinerary.flightBookings?.flightsBookedByUs && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const depFlight = itinerary.flightBookings?.flights?.find(f => f.type === 'departure');
                                    if (depFlight) {
                                      handleUpdateDepartureDetails(dayIndex, {
                                        enabled: true,
                                        transitType: 'flight',
                                        point: 'Airport',
                                        flightOrTrainNumber: `${depFlight.airline || ''} ${depFlight.flightNumber || ''}`.trim(),
                                        departureTime: depFlight.departureTime || '',
                                        dropLocation: depFlight.departureCity || ''
                                      });
                                    }
                                  }}
                                  className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-white hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 transition shadow-2xs flex items-center gap-1"
                                >
                                  <Plane className="w-3 h-3 text-sky-600" />
                                  <span>Sync Return Flight</span>
                                </button>
                              )}
                              <label className="inline-flex items-center gap-1.5 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-sky-200">
                                <input
                                  type="checkbox"
                                  checked={Boolean(day.departureDetails?.enabled)}
                                  onChange={(e) => handleUpdateDepartureDetails(dayIndex, { enabled: e.target.checked })}
                                  className="w-4 h-4 rounded text-sky-600"
                                />
                                <span className="text-xs font-semibold text-sky-900">
                                  Include Departure on Final Day
                                </span>
                              </label>
                            </div>
                          </div>

                          {Boolean(day.departureDetails?.enabled) && (() => {
                            const pt = day.departureDetails?.point || 'Airport';
                            const isTransfer = pt === 'Hotel Drop' || pt === 'City Center' || pt === 'Other';

                            return (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2 text-xs">
                                {/* Logistics Mode Toggle — automatically hidden when Hotel Pick/Drop, City Center, or Other Location is selected */}
                                {!isTransfer && (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Logistics Mode
                                    </label>
                                    <div className="flex items-center rounded-lg bg-white border border-sky-200 p-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateDepartureDetails(dayIndex, {
                                            transitType: 'flight',
                                            point: 'Airport'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.departureDetails?.transitType || (day.departureDetails?.point === 'Railway Station' ? 'train' : day.departureDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'flight'
                                            ? 'bg-sky-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Plane className="w-3.5 h-3.5" />
                                        <span>Flight</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateDepartureDetails(dayIndex, {
                                            transitType: 'train',
                                            point: 'Railway Station'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.departureDetails?.transitType || (day.departureDetails?.point === 'Railway Station' ? 'train' : day.departureDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'train'
                                            ? 'bg-sky-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Train className="w-3.5 h-3.5" />
                                        <span>Train</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleUpdateDepartureDetails(dayIndex, {
                                            transitType: 'bus',
                                            point: 'Bus Terminal'
                                          });
                                        }}
                                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition ${
                                          (day.departureDetails?.transitType || (day.departureDetails?.point === 'Railway Station' ? 'train' : day.departureDetails?.point === 'Bus Terminal' ? 'bus' : 'flight')) === 'bus'
                                            ? 'bg-sky-600 text-white shadow-2xs'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Bus className="w-3.5 h-3.5" />
                                        <span>Bus</span>
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    {isTransfer ? 'Transfer Drop-off Point' : 'Departure Point / Drop-Off'}
                                  </label>
                                  <select
                                    value={day.departureDetails?.point || 'Airport'}
                                    onChange={(e) => {
                                      const val = e.target.value as any;
                                      const tt = val === 'Railway Station' ? 'train' : val === 'Bus Terminal' ? 'bus' : 'flight';
                                      handleUpdateDepartureDetails(dayIndex, { point: val, transitType: tt });
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none"
                                  >
                                    <option value="Airport">Airport (Domestic / International)</option>
                                    <option value="Railway Station">Train Station</option>
                                    <option value="Bus Terminal">Bus Terminal</option>
                                    <option value="Hotel Drop">Hotel Drop-off</option>
                                    <option value="City Center">City Center Drop-off</option>
                                    <option value="Other">Other Location Drop-off</option>
                                  </select>
                                </div>

                                {/* When Hotel Drop, City Center, or Other Location is selected: show Drop-off Location and hide flight/railway inputs */}
                                {isTransfer ? (
                                  <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      Drop-off Location / Landmark / Address
                                    </label>
                                    <input
                                      type="text"
                                      placeholder={
                                        pt === 'Hotel Drop'
                                          ? 'e.g. Hotel Radisson Blu, Aerocity'
                                          : pt === 'City Center'
                                          ? 'e.g. Connaught Place / Central Market'
                                          : 'e.g. Specific drop address or landmark'
                                      }
                                      value={day.departureDetails?.dropLocation || ''}
                                      onChange={(e) => handleUpdateDepartureDetails(dayIndex, { dropLocation: e.target.value })}
                                      className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none"
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                      {(day.departureDetails?.transitType === 'bus' || day.departureDetails?.point === 'Bus Terminal')
                                        ? 'Bus Service & Registration / Route'
                                        : (day.departureDetails?.transitType || (day.departureDetails?.point === 'Railway Station' ? 'train' : 'flight')) === 'train'
                                        ? 'Train Number & Name / Station'
                                        : 'Flight Number & Terminal'}
                                    </label>
                                    <input
                                      type="text"
                                      placeholder={
                                        (day.departureDetails?.transitType === 'bus' || day.departureDetails?.point === 'Bus Terminal')
                                          ? 'e.g. Zingbus / ISBT Drop'
                                          : (day.departureDetails?.transitType || (day.departureDetails?.point === 'Railway Station' ? 'train' : 'flight')) === 'train'
                                          ? 'e.g. 20171 Vande Bharat Express'
                                          : 'e.g. Air India AI-402 / T2'
                                      }
                                      value={day.departureDetails?.flightOrTrainNumber || ''}
                                      onChange={(e) => handleUpdateDepartureDetails(dayIndex, { flightOrTrainNumber: e.target.value })}
                                      className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none font-mono"
                                    />
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                    {isTransfer ? 'Drop-off Time' : 'Departure Time'}
                                  </label>
                                  <input
                                    type="text"
                                    placeholder={isTransfer ? 'e.g. 05:00 PM' : 'e.g. 18:45 PM'}
                                    value={day.departureDetails?.departureTime || ''}
                                    onChange={(e) => handleUpdateDepartureDetails(dayIndex, { departureTime: e.target.value })}
                                    className="w-full px-2.5 py-1.5 bg-white border border-sky-200 rounded-lg focus:outline-none"
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Multi-City Circuit Toggle */}
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center gap-2">
                          <Compass className="w-4 h-4 text-purple-600" />
                          <div>
                            <span className="text-xs font-bold text-slate-900">
                              Multi-City Sightseeing Circuit for Day {day.dayNumber}
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              Add intermediate cities (e.g. Agra + Fatehpur Sikri + Jaipur) with inter-city drives and check-ins
                            </span>
                          </div>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs">
                          <input
                            type="checkbox"
                            checked={!!day.isMultiCity}
                            onChange={(e) => handleToggleMultiCity(dayIndex, e.target.checked)}
                            className="w-4 h-4 rounded text-purple-600"
                          />
                          <span className="text-xs font-bold text-purple-900">
                            {day.isMultiCity ? 'Multi-City Enabled' : 'Enable Multi-City'}
                          </span>
                        </label>
                      </div>

                      {/* MULTI-CITY BUILDER INTERFACE */}
                      {day.isMultiCity ? (
                        <div className="space-y-4 p-4 rounded-xl bg-purple-50/40 border border-purple-200">
                          <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                            <span className="text-xs font-bold text-purple-950 uppercase tracking-wider">
                              Multi-City Sightseeing Legs ({day.cities?.length || 0} Cities)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAddCityToDay(dayIndex)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 bg-white hover:bg-purple-100 px-2.5 py-1 rounded-lg border border-purple-200 transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add City to Day</span>
                            </button>
                          </div>

                          <div className="space-y-4">
                            {day.cities?.map((city, cityIdx) => {
                              const allCities = day.cities || [];
                              const nextCityObj = allCities[cityIdx + 1];
                              const nextCityName = nextCityObj?.destination || 'Next Destination';
                              const hasNextCity = cityIdx < allCities.length - 1;
                              const cityAttractions = localAttractions.filter(
                                a => a.destinationName.toLowerCase() === city.destination.toLowerCase()
                              );

                              return (
                                <div key={city.id || cityIdx} className="bg-white rounded-xl p-4 border border-purple-200 shadow-2xs space-y-3">
                                  
                                  {/* City Bar */}
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-1.5 flex-1 min-w-[240px]">
                                      <span className="w-5 h-5 rounded-full bg-purple-600 text-white font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                                        {cityIdx + 1}
                                      </span>
                                      {customCityMode[`${dayIndex}-${cityIdx}`] ? (
                                        <input
                                          type="text"
                                          value={city.destination}
                                          onChange={(e) => handleUpdateCityInDay(dayIndex, cityIdx, 'destination', e.target.value)}
                                          placeholder="Enter city/destination name..."
                                          className="font-bold text-xs bg-purple-50/70 border border-purple-300 rounded-lg px-2.5 py-1 text-purple-950 focus:outline-none flex-1 min-w-[130px]"
                                        />
                                      ) : (
                                        <select
                                          value={city.destination}
                                          onChange={(e) => handleUpdateCityInDay(dayIndex, cityIdx, 'destination', e.target.value)}
                                          className="font-bold text-xs bg-purple-50 border border-purple-200 rounded-lg px-2.5 py-1 text-purple-950 focus:outline-none flex-1 min-w-[130px]"
                                        >
                                          {destinationsByCountry.map(([country, dests]) => (
                                            <optgroup key={country} label={country}>
                                              {dests.map(d => (
                                                <option key={d.id} value={d.name}>{d.name} ({d.state})</option>
                                              ))}
                                            </optgroup>
                                          ))}
                                        </select>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setCustomCityMode(prev => ({ ...prev, [`${dayIndex}-${cityIdx}`]: !prev[`${dayIndex}-${cityIdx}`] }))}
                                        className="p-1 text-purple-700 hover:text-purple-950 hover:bg-purple-100 rounded transition"
                                        title={customCityMode[`${dayIndex}-${cityIdx}`] ? 'Select from list' : 'Edit name / custom entry'}
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditCatalogueDestination(city.destination, dayIndex, cityIdx)}
                                        className="p-1 text-purple-700 hover:text-purple-950 hover:bg-purple-100 rounded transition"
                                        title="Edit destination details in catalogue"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenAddDestination(dayIndex, cityIdx)}
                                        className="p-1 text-indigo-700 hover:text-indigo-950 hover:bg-indigo-50 rounded transition flex items-center"
                                        title="Add new destination to catalogue"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>

                                    {/* Check-in, Check-out and Direct Transfer checkboxes */}
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <label className="inline-flex items-center gap-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={!!city.checkOut}
                                          onChange={(e) => handleUpdateCityInDay(dayIndex, cityIdx, 'checkOut', e.target.checked)}
                                          className="w-3.5 h-3.5 rounded text-amber-600"
                                        />
                                        <span className="text-[11px] font-medium text-slate-700">Hotel Check-Out</span>
                                      </label>

                                      <label className="inline-flex items-center gap-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={!!city.checkIn}
                                          onChange={(e) => handleUpdateCityInDay(dayIndex, cityIdx, 'checkIn', e.target.checked)}
                                          className="w-3.5 h-3.5 rounded text-indigo-600"
                                        />
                                        <span className="text-[11px] font-medium text-slate-700">Hotel Check-In</span>
                                      </label>

                                      {/* Skip sightseeing / direct transfer option */}
                                      <label className="inline-flex items-center gap-1 cursor-pointer bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                        <input
                                          type="checkbox"
                                          checked={!!city.skipSightseeing}
                                          onChange={(e) => handleUpdateCityInDay(dayIndex, cityIdx, 'skipSightseeing', e.target.checked)}
                                          className="w-3.5 h-3.5 rounded text-amber-700"
                                        />
                                        <span className="text-[10px] font-semibold text-amber-900">
                                          Proceed to next destination without sightseeing in {city.destination}
                                        </span>
                                      </label>

                                      {day.cities && day.cities.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveCityFromDay(dayIndex, cityIdx)}
                                          className="text-slate-400 hover:text-rose-600 p-1 ml-auto"
                                          title="Remove City"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Sights in this city or Direct Transfer Notice */}
                                  {city.skipSightseeing ? (
                                    <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                                      <span>✓ Direct transfer mode active: Guests check out and proceed directly to next destination without sightseeing in {city.destination}. (Reflected in narrative)</span>
                                    </div>
                                  ) : (
                                    <div>
                                      <div className="flex items-center justify-between mb-1.5">
                                        <label className="block text-[11px] font-bold text-slate-700">
                                          Sights in {city.destination} ({city.attractionNames.length} selected):
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() => handleOpenAddCustomAttraction(dayIndex, city.destination, cityIdx)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 hover:bg-purple-200 text-purple-800 transition"
                                        >
                                          <Plus className="w-2.5 h-2.5" />
                                          <span>+ Add Custom Attraction</span>
                                        </button>
                                      </div>
                                      {cityAttractions.length === 0 ? (
                                        <div className="p-2.5 bg-purple-50/50 border border-purple-100 rounded-lg text-[11px] text-slate-600 flex items-center justify-between">
                                          <span>No preloaded attractions for {city.destination}.</span>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenAddCustomAttraction(dayIndex, city.destination, cityIdx)}
                                            className="px-2 py-0.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded text-[10px] flex items-center gap-1"
                                          >
                                            <Plus className="w-2.5 h-2.5" />
                                            <span>Add Attraction</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                          {cityAttractions.map(att => {
                                            const isSelected = city.attractionIds.includes(att.id);
                                            return (
                                              <div
                                                key={att.id}
                                                onClick={() => handleToggleCityAttraction(dayIndex, cityIdx, att)}
                                                className={`flex items-start gap-2 p-1.5 rounded-lg border text-[11px] cursor-pointer transition ${
                                                  isSelected
                                                    ? 'bg-purple-50/80 border-purple-400 text-purple-950 font-medium'
                                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                                }`}
                                              >
                                                <div className={`w-3.5 h-3.5 mt-0.5 rounded flex items-center justify-center border shrink-0 ${
                                                  isSelected ? 'bg-purple-600 border-purple-600 text-white' : 'border-slate-300'
                                                }`}>
                                                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                                </div>
                                                {att.image && (
                                                  <div className="w-7 h-7 rounded shrink-0 overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs">
                                                    <SafeImage src={att.image} alt={att.name} className="w-full h-full object-cover" />
                                                  </div>
                                                )}
                                                <div className="flex-1 min-w-0">
                                                  <div className="truncate font-semibold">{att.name}</div>
                                                  <div className="text-[9px] text-slate-400">{att.duration}</div>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={(e) => handleOpenEditAttraction(att, e)}
                                                  className="text-slate-400 hover:text-purple-600 p-0.5"
                                                  title="Edit attraction info & image"
                                                >
                                                  <Edit3 className="w-3 h-3" />
                                                </button>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Inter-City Transit Options (Car, Flight, Train) */}
                                  {hasNextCity && (
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-3">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2">
                                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                          <span>Transit to {nextCityName}:</span>
                                        </div>

                                        {/* Mode Selector Tabs */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 md:flex md:flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs gap-0.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              handleUpdateCityInDay(dayIndex, cityIdx, { transitType: 'car' });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              (!city.transitType || city.transitType === 'car')
                                                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Car className="w-3.5 h-3.5" />
                                            <span>Car</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentFl = city.flightToNext || {
                                                airline: 'IndiGo',
                                                flightNumber: '6E-452',
                                                departureAirport: `${city.destination} Airport`,
                                                departureCity: city.destination,
                                                departureTime: '11:00 AM',
                                                arrivalAirport: `${nextCityName} Airport`,
                                                arrivalCity: nextCityName,
                                                arrivalTime: '12:15 PM',
                                                pnr: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'flight',
                                                flightToNext: currentFl
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'flight'
                                                ? 'bg-indigo-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Plane className="w-3.5 h-3.5" />
                                            <span>Flight</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentTr = city.trainToNext || {
                                                trainNumber: '12002',
                                                trainName: 'Shatabdi Express',
                                                departureStation: `${city.destination} Junction`,
                                                departureTime: '06:15 AM',
                                                arrivalStation: `${nextCityName} Cantt`,
                                                arrivalTime: '08:45 AM',
                                                coachClass: 'Executive Chair Car (EC)',
                                                pnr: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'train',
                                                trainToNext: currentTr
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'train'
                                                ? 'bg-emerald-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Train className="w-3.5 h-3.5" />
                                            <span>Train</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentBs = city.busToNext || {
                                                busNumber: 'DL-01-A-8822',
                                                operator: 'Zingbus Premium',
                                                departureStation: `${city.destination} ISBT`,
                                                departureTime: '09:00 PM',
                                                arrivalStation: `${nextCityName} Central Bus Stand`,
                                                arrivalTime: '06:00 AM',
                                                seatType: 'AC Multi-Axle Sleeper',
                                                pnr: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'bus',
                                                busToNext: currentBs
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'bus'
                                                ? 'bg-amber-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Bus className="w-3.5 h-3.5" />
                                            <span>Bus</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentCr = city.cruiseToNext || {
                                                cruiseLine: 'Cordelia Cruises',
                                                vesselName: 'MV Empress',
                                                departurePort: `${city.destination} Cruise Port`,
                                                departureTime: '04:00 PM',
                                                arrivalPort: `${nextCityName} Port`,
                                                arrivalTime: '08:00 AM',
                                                cabinCategory: 'Ocean View Stateroom',
                                                bookingRef: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'cruise',
                                                cruiseToNext: currentCr
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'cruise'
                                                ? 'bg-cyan-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Ship className="w-3.5 h-3.5" />
                                            <span>Cruise</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentFe = city.ferryToNext || {
                                                operator: 'Makruzz',
                                                vesselName: 'Makruzz Gold',
                                                departurePort: `${city.destination} Jetty`,
                                                departureTime: '08:30 AM',
                                                arrivalPort: `${nextCityName} Harbour`,
                                                arrivalTime: '10:00 AM',
                                                ticketClass: 'Premium Class',
                                                bookingRef: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'ferry',
                                                ferryToNext: currentFe
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'ferry'
                                                ? 'bg-teal-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <Sailboat className="w-3.5 h-3.5" />
                                            <span>Ferry</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentTt = city.toyTrainToNext || {
                                                trainNumber: '52451',
                                                trainName: 'Heritage Toy Train',
                                                departureStation: `${city.destination} Railway Stn`,
                                                departureTime: '06:00 AM',
                                                arrivalStation: `${nextCityName} Stn`,
                                                arrivalTime: '11:15 AM',
                                                coachClass: 'VistaDome Chair Car',
                                                pnr: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'toy_train',
                                                toyTrainToNext: currentTt
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'toy_train'
                                                ? 'bg-rose-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <TrainTrack className="w-3.5 h-3.5" />
                                            <span>Toy Train</span>
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const currentSp = city.seaplaneToNext || {
                                                operator: 'Scenic Seaplane Charter',
                                                flightNumber: 'SP-101',
                                                departurePoint: `${city.destination} Water Aerodrome`,
                                                departureTime: '09:00 AM',
                                                arrivalPoint: `${nextCityName} Lagoon Platform`,
                                                arrivalTime: '09:45 AM',
                                                bookingRef: ''
                                              };
                                              handleUpdateCityInDay(dayIndex, cityIdx, {
                                                transitType: 'seaplane',
                                                seaplaneToNext: currentSp
                                              });
                                            }}
                                            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md text-xs font-bold transition ${
                                              city.transitType === 'seaplane'
                                                ? 'bg-sky-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                            }`}
                                          >
                                            <PlaneTakeoff className="w-3.5 h-3.5" />
                                            <span>Seaplane</span>
                                          </button>
                                        </div>
                                      </div>

                                      {/* CAR MODE DETAILS */}
                                      {(!city.transitType || city.transitType === 'car') && (
                                        <div className="space-y-2">
                                          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900">
                                            <div className="flex items-center gap-1.5">
                                              <Car className="w-3.5 h-3.5 text-amber-600" />
                                              <span>Highway Drive: {city.destination} → {nextCityName}</span>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Route / Via</label>
                                              <input
                                                type="text"
                                                placeholder="Route via (e.g. Expressway / Highway)"
                                                value={city.driveToNext?.routeVia || ''}
                                                onChange={(e) => {
                                                  const updatedDrive = {
                                                    toCity: nextCityName,
                                                    distanceKm: city.driveToNext?.distanceKm || 0,
                                                    driveTime: city.driveToNext?.driveTime || '',
                                                    routeVia: e.target.value
                                                  };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'driveToNext', updatedDrive);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Distance (km)</label>
                                              <input
                                                type="number"
                                                placeholder="Distance (km)"
                                                value={city.driveToNext?.distanceKm || ''}
                                                onChange={(e) => {
                                                  const updatedDrive = {
                                                    toCity: nextCityName,
                                                    distanceKm: parseInt(e.target.value) || 0,
                                                    driveTime: city.driveToNext?.driveTime || '',
                                                    routeVia: city.driveToNext?.routeVia
                                                  };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'driveToNext', updatedDrive);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Drive Time</label>
                                              <input
                                                type="text"
                                                placeholder="Drive Time (e.g. 4 Hours)"
                                                value={city.driveToNext?.driveTime || ''}
                                                onChange={(e) => {
                                                  const updatedDrive = {
                                                    toCity: nextCityName,
                                                    distanceKm: city.driveToNext?.distanceKm || 0,
                                                    driveTime: e.target.value,
                                                    routeVia: city.driveToNext?.routeVia
                                                  };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'driveToNext', updatedDrive);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* FLIGHT MODE DETAILS */}
                                      {city.transitType === 'flight' && (
                                        <div className="space-y-2 bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100">
                                          <div className="flex items-center gap-1.5 font-bold text-indigo-950 text-[11px]">
                                            <Plane className="w-3.5 h-3.5 text-indigo-600" />
                                            <span>Flight Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Airline</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. IndiGo, Air India"
                                                value={city.flightToNext?.airline || ''}
                                                onChange={(e) => {
                                                  const updatedFl = { ...city.flightToNext!, flightNumber: city.flightToNext?.flightNumber || '', airline: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-indigo-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Flight Number</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. 6E-452"
                                                value={city.flightToNext?.flightNumber || ''}
                                                onChange={(e) => {
                                                  const updatedFl = { ...city.flightToNext!, flightNumber: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-indigo-200 rounded font-mono font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Departure Airport & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Port"
                                                  value={city.flightToNext?.departureAirport || ''}
                                                  onChange={(e) => {
                                                    const updatedFl = { ...city.flightToNext!, flightNumber: city.flightToNext?.flightNumber || '', departureAirport: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-indigo-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.flightToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedFl = { ...city.flightToNext!, flightNumber: city.flightToNext?.flightNumber || '', departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-indigo-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Arrival Airport & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Port"
                                                  value={city.flightToNext?.arrivalAirport || ''}
                                                  onChange={(e) => {
                                                    const updatedFl = { ...city.flightToNext!, flightNumber: city.flightToNext?.flightNumber || '', arrivalAirport: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-indigo-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.flightToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedFl = { ...city.flightToNext!, flightNumber: city.flightToNext?.flightNumber || '', arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'flightToNext', updatedFl);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-indigo-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* TRAIN MODE DETAILS */}
                                      {city.transitType === 'train' && (
                                        <div className="space-y-2 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100">
                                          <div className="flex items-center gap-1.5 font-bold text-emerald-950 text-[11px]">
                                            <Train className="w-3.5 h-3.5 text-emerald-600" />
                                            <span>Train Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Train Name</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Shatabdi / Vande Bharat"
                                                value={city.trainToNext?.trainName || ''}
                                                onChange={(e) => {
                                                  const updatedTr = { ...city.trainToNext!, trainNumber: city.trainToNext?.trainNumber || '', trainName: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-emerald-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Train Number</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. 12002"
                                                value={city.trainToNext?.trainNumber || ''}
                                                onChange={(e) => {
                                                  const updatedTr = { ...city.trainToNext!, trainNumber: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-emerald-200 rounded font-mono font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Departure Station & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Stn"
                                                  value={city.trainToNext?.departureStation || ''}
                                                  onChange={(e) => {
                                                    const updatedTr = { ...city.trainToNext!, trainNumber: city.trainToNext?.trainNumber || '', departureStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-emerald-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.trainToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedTr = { ...city.trainToNext!, trainNumber: city.trainToNext?.trainNumber || '', departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-emerald-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Arrival Station & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Stn"
                                                  value={city.trainToNext?.arrivalStation || ''}
                                                  onChange={(e) => {
                                                    const updatedTr = { ...city.trainToNext!, trainNumber: city.trainToNext?.trainNumber || '', arrivalStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-emerald-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.trainToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedTr = { ...city.trainToNext!, trainNumber: city.trainToNext?.trainNumber || '', arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'trainToNext', updatedTr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-emerald-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* BUS MODE DETAILS */}
                                      {city.transitType === 'bus' && (
                                        <div className="space-y-2 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200">
                                          <div className="flex items-center gap-1.5 font-bold text-amber-950 text-[11px]">
                                            <Bus className="w-3.5 h-3.5 text-amber-700" />
                                            <span>Bus / Coach Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Operator / Service</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Zingbus / Volvo Multi-Axle"
                                                value={city.busToNext?.operator || ''}
                                                onChange={(e) => {
                                                  const updatedBs = { ...city.busToNext, operator: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-amber-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Bus / Vehicle No.</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. DL-01-A-1234"
                                                value={city.busToNext?.busNumber || ''}
                                                onChange={(e) => {
                                                  const updatedBs = { ...city.busToNext, busNumber: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-amber-200 rounded font-mono font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Boarding Point & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Terminal"
                                                  value={city.busToNext?.departureStation || ''}
                                                  onChange={(e) => {
                                                    const updatedBs = { ...city.busToNext, departureStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-amber-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.busToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedBs = { ...city.busToNext, departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-amber-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Drop Point & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Terminal"
                                                  value={city.busToNext?.arrivalStation || ''}
                                                  onChange={(e) => {
                                                    const updatedBs = { ...city.busToNext, arrivalStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-amber-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.busToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedBs = { ...city.busToNext, arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'busToNext', updatedBs);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-amber-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* CRUISE MODE DETAILS */}
                                      {city.transitType === 'cruise' && (
                                        <div className="space-y-2 bg-cyan-50/60 p-2.5 rounded-lg border border-cyan-200">
                                          <div className="flex items-center gap-1.5 font-bold text-cyan-950 text-[11px]">
                                            <Ship className="w-3.5 h-3.5 text-cyan-700" />
                                            <span>Cruise Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Cruise Line</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Cordelia / Costa / Nile Cruise"
                                                value={city.cruiseToNext?.cruiseLine || ''}
                                                onChange={(e) => {
                                                  const updatedCr = { ...city.cruiseToNext, cruiseLine: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-cyan-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Vessel Name</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. MV Empress"
                                                value={city.cruiseToNext?.vesselName || ''}
                                                onChange={(e) => {
                                                  const updatedCr = { ...city.cruiseToNext, vesselName: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-cyan-200 rounded font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Departure Port & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Port"
                                                  value={city.cruiseToNext?.departurePort || ''}
                                                  onChange={(e) => {
                                                    const updatedCr = { ...city.cruiseToNext, departurePort: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-cyan-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.cruiseToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedCr = { ...city.cruiseToNext, departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-cyan-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Arrival Port & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Port"
                                                  value={city.cruiseToNext?.arrivalPort || ''}
                                                  onChange={(e) => {
                                                    const updatedCr = { ...city.cruiseToNext, arrivalPort: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-cyan-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.cruiseToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedCr = { ...city.cruiseToNext, arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'cruiseToNext', updatedCr);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-cyan-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* FERRY MODE DETAILS */}
                                      {city.transitType === 'ferry' && (
                                        <div className="space-y-2 bg-teal-50/60 p-2.5 rounded-lg border border-teal-200">
                                          <div className="flex items-center gap-1.5 font-bold text-teal-950 text-[11px]">
                                            <Sailboat className="w-3.5 h-3.5 text-teal-700" />
                                            <span>Ferry Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Ferry Operator</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Makruzz / Nautika / Green Ocean"
                                                value={city.ferryToNext?.operator || ''}
                                                onChange={(e) => {
                                                  const updatedFe = { ...city.ferryToNext, operator: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-teal-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Vessel / Class</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Makruzz Gold / Premium"
                                                value={city.ferryToNext?.vesselName || ''}
                                                onChange={(e) => {
                                                  const updatedFe = { ...city.ferryToNext, vesselName: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-teal-200 rounded font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Boarding Jetty & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Jetty"
                                                  value={city.ferryToNext?.departurePort || ''}
                                                  onChange={(e) => {
                                                    const updatedFe = { ...city.ferryToNext, departurePort: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-teal-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.ferryToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedFe = { ...city.ferryToNext, departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-teal-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Disembarkation Jetty & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Jetty"
                                                  value={city.ferryToNext?.arrivalPort || ''}
                                                  onChange={(e) => {
                                                    const updatedFe = { ...city.ferryToNext, arrivalPort: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-teal-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.ferryToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedFe = { ...city.ferryToNext, arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'ferryToNext', updatedFe);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-teal-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* TOY TRAIN MODE DETAILS */}
                                      {city.transitType === 'toy_train' && (
                                        <div className="space-y-2 bg-rose-50/60 p-2.5 rounded-lg border border-rose-200">
                                          <div className="flex items-center gap-1.5 font-bold text-rose-950 text-[11px]">
                                            <TrainTrack className="w-3.5 h-3.5 text-rose-700" />
                                            <span>Heritage Mountain Toy Train: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Toy Train Name</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Kalka-Shimla / Darjeeling Toy Train"
                                                value={city.toyTrainToNext?.trainName || ''}
                                                onChange={(e) => {
                                                  const updatedTt = { ...city.toyTrainToNext, trainName: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-rose-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Train Number / Class</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. 52451 / First Class VistaDome"
                                                value={city.toyTrainToNext?.trainNumber || ''}
                                                onChange={(e) => {
                                                  const updatedTt = { ...city.toyTrainToNext, trainNumber: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-rose-200 rounded font-mono font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Departure Station & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Station"
                                                  value={city.toyTrainToNext?.departureStation || ''}
                                                  onChange={(e) => {
                                                    const updatedTt = { ...city.toyTrainToNext, departureStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-rose-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.toyTrainToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedTt = { ...city.toyTrainToNext, departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-rose-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Arrival Station & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Station"
                                                  value={city.toyTrainToNext?.arrivalStation || ''}
                                                  onChange={(e) => {
                                                    const updatedTt = { ...city.toyTrainToNext, arrivalStation: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-rose-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.toyTrainToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedTt = { ...city.toyTrainToNext, arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'toyTrainToNext', updatedTt);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-rose-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                      {/* SEAPLANE MODE DETAILS */}
                                      {city.transitType === 'seaplane' && (
                                        <div className="space-y-2 bg-sky-50/60 p-2.5 rounded-lg border border-sky-200">
                                          <div className="flex items-center gap-1.5 font-bold text-sky-950 text-[11px]">
                                            <PlaneTakeoff className="w-3.5 h-3.5 text-sky-700" />
                                            <span>Seaplane Sector: {city.destination} ➔ {nextCityName}</span>
                                          </div>

                                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Seaplane Operator</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. Trans Maldivian / SpiceShuttle"
                                                value={city.seaplaneToNext?.operator || ''}
                                                onChange={(e) => {
                                                  const updatedSp = { ...city.seaplaneToNext, operator: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-sky-200 rounded"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Flight / Tail No.</label>
                                              <input
                                                type="text"
                                                placeholder="e.g. SP-101 / 8Q-TMD"
                                                value={city.seaplaneToNext?.flightNumber || ''}
                                                onChange={(e) => {
                                                  const updatedSp = { ...city.seaplaneToNext, flightNumber: e.target.value };
                                                  handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                }}
                                                className="w-full px-2 py-1 bg-white border border-sky-200 rounded font-mono font-semibold"
                                              />
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Departure Waterdrome & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Dock"
                                                  value={city.seaplaneToNext?.departurePoint || ''}
                                                  onChange={(e) => {
                                                    const updatedSp = { ...city.seaplaneToNext, departurePoint: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-sky-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.seaplaneToNext?.departureTime || ''}
                                                  onChange={(e) => {
                                                    const updatedSp = { ...city.seaplaneToNext, departureTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-sky-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>

                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Arrival Waterdrome & Time</label>
                                              <div className="grid grid-cols-2 gap-1">
                                                <input
                                                  type="text"
                                                  placeholder="Dock"
                                                  value={city.seaplaneToNext?.arrivalPoint || ''}
                                                  onChange={(e) => {
                                                    const updatedSp = { ...city.seaplaneToNext, arrivalPoint: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-sky-200 rounded text-[10px]"
                                                />
                                                <input
                                                  type="text"
                                                  placeholder="Time"
                                                  value={city.seaplaneToNext?.arrivalTime || ''}
                                                  onChange={(e) => {
                                                    const updatedSp = { ...city.seaplaneToNext, arrivalTime: e.target.value };
                                                    handleUpdateCityInDay(dayIndex, cityIdx, 'seaplaneToNext', updatedSp);
                                                  }}
                                                  className="px-1.5 py-1 bg-white border border-sky-200 rounded text-[10px]"
                                                />
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                </div>
                              );
                            })}
                          </div>

                          {/* Overnight Stay City selection for multi-city */}
                          {day.departureDetails?.enabled ? (
                            <div className="p-3 bg-sky-50/80 rounded-xl border border-dashed border-sky-200 flex items-center gap-2.5 text-xs text-sky-900">
                              <Plane className="w-4 h-4 text-sky-600 flex-shrink-0" />
                              <div>
                                <span className="font-bold block">Overnight Stay Not Applicable</span>
                                <span className="text-[11px] text-sky-700">Departure scheduled on this day. Hotel and overnight stay are disabled.</span>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3 bg-white rounded-xl border border-purple-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                              <div>
                                <span className="font-bold text-slate-800 block">
                                  Which city is the overnight stay?
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  Current overnight: <strong className="text-purple-700">{day.overnightLocation}</strong>
                                </span>
                              </div>
                              <select
                                value={day.overnightLocation}
                                onChange={(e) => handleUpdateDayField(dayIndex, 'overnightLocation', e.target.value)}
                                className="font-bold text-xs bg-purple-50 border border-purple-300 rounded-lg px-3 py-1.5 text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-400"
                              >
                                <optgroup label="Cities in Today's Circuit">
                                  {day.cities?.map(c => (
                                    <option key={c.id || c.destination} value={c.destination}>
                                      Overnight in {c.destination}
                                    </option>
                                  ))}
                                </optgroup>
                                {destinationsByCountry.map(([country, dests]) => {
                                  const nonCircuitDests = dests.filter(d => !day.cities?.some(c => c.destination.toLowerCase() === d.name.toLowerCase()));
                                  if (nonCircuitDests.length === 0) return null;
                                  return (
                                    <optgroup key={country} label={`${country} Destinations`}>
                                      {nonCircuitDests.map(d => (
                                        <option key={d.id} value={d.name}>
                                          Overnight in {d.name} ({d.state})
                                        </option>
                                      ))}
                                    </optgroup>
                                  );
                                })}
                              </select>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* SINGLE DESTINATION DAY */
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50/70 border border-slate-200">
                            {/* Sightseeing Location */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-xs font-semibold text-slate-800">
                                  Primary Sightseeing Destination <span className="text-rose-500">*</span>
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setCustomDestMode(prev => ({ ...prev, [dayIndex]: !prev[dayIndex] }))}
                                    className="text-[11px] text-amber-700 hover:text-amber-900 font-medium flex items-center gap-1 hover:underline"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                    <span>{customDestMode[dayIndex] ? 'Select List' : 'Edit / Custom Name'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAddDestination(dayIndex)}
                                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-0.5 hover:underline"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add New</span>
                                  </button>
                                </div>
                              </div>

                              {customDestMode[dayIndex] ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={day.destination}
                                    onChange={(e) => handleUpdateDayField(dayIndex, 'destination', e.target.value)}
                                    placeholder="Enter destination name..."
                                    className="flex-1 px-3 py-2 text-xs bg-amber-50/50 border border-amber-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold text-slate-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditCatalogueDestination(day.destination, dayIndex)}
                                    title="Edit this destination in database"
                                    className="p-2 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg border border-slate-200 transition"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={day.destination}
                                    onChange={(e) => handleUpdateDayField(dayIndex, 'destination', e.target.value)}
                                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
                                  >
                                    {destinationsByCountry.map(([country, dests]) => (
                                      <optgroup key={country} label={country}>
                                        {dests.map((d) => (
                                          <option key={d.id} value={d.name}>
                                            {d.name} ({d.state})
                                          </option>
                                        ))}
                                      </optgroup>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditCatalogueDestination(day.destination, dayIndex)}
                                    title="Edit this destination in database"
                                    className="p-2 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg border border-slate-200 transition"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Overnight Stay Checkbox & Location */}
                            {day.departureDetails?.enabled ? (
                              <div>
                                <label className="text-xs font-semibold text-slate-800 block mb-1">
                                  Overnight Stay Location
                                </label>
                                <div className="p-2.5 rounded-lg bg-sky-50/80 border border-dashed border-sky-200 text-xs text-sky-900 flex items-center gap-2">
                                  <Plane className="w-3.5 h-3.5 text-sky-600 flex-shrink-0" />
                                  <span className="text-[11px]"><strong>Departure Day:</strong> No overnight stay scheduled for this day.</span>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="text-xs font-semibold text-slate-800">
                                    Overnight Stay Location
                                  </label>
                                  <div className="flex items-center gap-2">
                                    {!day.isOvernightSameLocation && (
                                      <button
                                        type="button"
                                        onClick={() => setCustomOvernightMode(prev => ({ ...prev, [dayIndex]: !prev[dayIndex] }))}
                                        className="text-[11px] text-amber-700 hover:text-amber-900 font-medium flex items-center gap-1 hover:underline"
                                      >
                                        <Edit2 className="w-2.5 h-2.5" />
                                        <span>{customOvernightMode[dayIndex] ? 'Select List' : 'Custom'}</span>
                                      </button>
                                    )}
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={day.isOvernightSameLocation}
                                        onChange={(e) => handleUpdateDayField(dayIndex, 'isOvernightSameLocation', e.target.checked)}
                                        className="w-3.5 h-3.5 rounded text-indigo-600"
                                      />
                                      <span className="text-[11px] font-medium text-indigo-900">
                                        Same as sightseeing ({day.destination})
                                      </span>
                                    </label>
                                  </div>
                                </div>

                                {day.isOvernightSameLocation ? (
                                  <div className="px-3 py-2 text-xs bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-medium">
                                    Overnight in {day.destination} (Local Stay)
                                  </div>
                                ) : customOvernightMode[dayIndex] ? (
                                  <input
                                    type="text"
                                    value={day.overnightLocation}
                                    onChange={(e) => handleUpdateDayField(dayIndex, 'overnightLocation', e.target.value)}
                                    placeholder="Type overnight city..."
                                    className="w-full px-3 py-2 text-xs bg-amber-50/50 border border-amber-300 rounded-lg focus:outline-none font-semibold text-slate-900"
                                  />
                                ) : (
                                  <select
                                    value={day.overnightLocation}
                                    onChange={(e) => handleUpdateDayField(dayIndex, 'overnightLocation', e.target.value)}
                                    className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none font-medium text-amber-900"
                                  >
                                    {destinationsByCountry.map(([country, dests]) => (
                                      <optgroup key={country} label={country}>
                                        {dests.map((d) => (
                                          <option key={d.id} value={d.name}>
                                            Overnight in {d.name}
                                          </option>
                                        ))}
                                      </optgroup>
                                    ))}
                                  </select>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Automatic Transfer Alert when overnight differs */}
                          {day.transfer && (
                            <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300 text-xs space-y-2">
                              <div className="flex items-center gap-1.5 font-bold text-amber-950">
                                <Car className="w-4 h-4 text-amber-600" />
                                <span>Inter-City Transfer: {day.transfer.from} → {day.transfer.to}</span>
                              </div>
                              <input
                                type="text"
                                value={day.transfer.description || ''}
                                onChange={(e) => {
                                  const updatedTransfer = { ...day.transfer!, description: e.target.value };
                                  handleUpdateDayField(dayIndex, 'transfer', updatedTransfer);
                                }}
                                placeholder="Transfer narrative"
                                className="w-full px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-md text-slate-800"
                              />
                            </div>
                          )}

                          {/* Attractions Selection for Single Destination */}
                          <div>
                            <div className="flex flex-wrap items-center justify-between mb-2 gap-2">
                              <div>
                                <label className="text-xs font-bold text-slate-900">
                                  Attractions to Cover in {day.destination} ({day.attractionNames.length} Selected)
                                </label>
                                <div className="text-[11px] text-slate-400">
                                  Click attraction to toggle · Click pencil icon to edit info & image
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleOpenAddCustomAttraction(dayIndex, day.destination)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>+ Add Custom Attraction</span>
                              </button>
                            </div>

                            {matchingAttractions.length === 0 ? (
                              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
                                <span>No preloaded attractions registered for {day.destination}.</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenAddCustomAttraction(dayIndex, day.destination)}
                                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-md text-[11px] flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add Attraction</span>
                                </button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {matchingAttractions.map((attraction) => {
                                  const isSelected = day.attractionIds.includes(attraction.id);
                                  return (
                                    <div
                                      key={attraction.id}
                                      onClick={() => handleToggleAttractionInDay(dayIndex, attraction)}
                                      className={`flex items-start gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition ${
                                        isSelected
                                          ? 'bg-amber-50/60 border-amber-400 text-slate-900 shadow-2xs'
                                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                                      }`}
                                    >
                                      <div className={`w-4 h-4 mt-0.5 rounded flex items-center justify-center border transition shrink-0 ${
                                        isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-300 bg-white'
                                      }`}>
                                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                      </div>
                                      {attraction.image && (
                                        <div className="w-7 h-7 rounded shrink-0 overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs">
                                          <SafeImage src={attraction.image} alt={attraction.name} className="w-full h-full object-cover" />
                                        </div>
                                      )}
                                      <div className="flex-1 min-w-0">
                                        <div className="font-semibold truncate">{attraction.name}</div>
                                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                          <span>{attraction.duration}</span>
                                          {attraction.unesco && (
                                            <span className="text-indigo-600 font-medium">· UNESCO</span>
                                          )}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={(e) => handleOpenEditAttraction(attraction, e)}
                                        className="text-slate-400 hover:text-amber-600 p-1"
                                        title="Edit attraction info & image"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {/* Shopping & Leisure Controls */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Shopping Toggle & Options */}
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-slate-900 block">
                                Shopping
                              </span>
                              <span className="text-[10px] text-slate-500 block">
                                {day.shoppingEnabled
                                  ? `Shopping${day.shoppingIfTimePermits ? ' if time permits' : ''} in the ${(day.shoppingTimeOfDay || 'evening').toLowerCase()}.`
                                  : 'Omitted from day schedule'}
                              </span>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={!!day.shoppingEnabled}
                              aria-label={`Toggle Shopping for Day ${day.dayNumber}`}
                              onClick={() => {
                                const nextEnabled = !day.shoppingEnabled;
                                setItinerary(prev => ({
                                  ...prev,
                                  days: prev.days.map((d, idx) => {
                                    if (idx !== dayIndex) return d;
                                    const updated: ItineraryDay = {
                                      ...d,
                                      shoppingEnabled: nextEnabled,
                                      shoppingTimeOfDay: d.shoppingTimeOfDay || 'evening',
                                      shoppingIfTimePermits: d.shoppingIfTimePermits ?? false
                                    };
                                    updated.description = syncShoppingAndLeisureDescription(d.description, updated);
                                    return updated;
                                  })
                                }));
                              }}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
                                day.shoppingEnabled ? 'bg-amber-500' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                  day.shoppingEnabled ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          {day.shoppingEnabled && (
                            <div className="space-y-2 pt-1 border-t border-slate-200/80">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-slate-700">
                                  If time permits
                                </span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={!!day.shoppingIfTimePermits}
                                  aria-label={`Toggle If time permits for Day ${day.dayNumber} shopping`}
                                  onClick={() => {
                                    const nextPermits = !day.shoppingIfTimePermits;
                                    setItinerary(prev => ({
                                      ...prev,
                                      days: prev.days.map((d, idx) => {
                                        if (idx !== dayIndex) return d;
                                        const updated: ItineraryDay = {
                                          ...d,
                                          shoppingEnabled: true,
                                          shoppingTimeOfDay: d.shoppingTimeOfDay || 'evening',
                                          shoppingIfTimePermits: nextPermits
                                        };
                                        updated.description = syncShoppingAndLeisureDescription(d.description, updated);
                                        return updated;
                                      })
                                    }));
                                  }}
                                  className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
                                    day.shoppingIfTimePermits ? 'bg-amber-500' : 'bg-slate-300'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                      day.shoppingIfTimePermits ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {([
                                  { value: 'morning', label: 'Morning' },
                                  { value: 'afternoon', label: 'Afternoon' },
                                  { value: 'evening', label: 'Evening' }
                                ] as const).map((slot) => {
                                  const active = (day.shoppingTimeOfDay || 'evening') === slot.value;
                                  return (
                                    <button
                                      key={slot.value}
                                      type="button"
                                      onClick={() => {
                                        setItinerary(prev => ({
                                          ...prev,
                                          days: prev.days.map((d, idx) => {
                                            if (idx !== dayIndex) return d;
                                            const updated: ItineraryDay = {
                                              ...d,
                                              shoppingEnabled: true,
                                              shoppingTimeOfDay: slot.value
                                            };
                                            updated.description = syncShoppingAndLeisureDescription(d.description, updated);
                                            return updated;
                                          })
                                        }));
                                      }}
                                      className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition ${
                                        active
                                          ? 'bg-amber-500 text-white shadow-2xs'
                                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {slot.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Leisure Toggle & Time Slot */}
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-slate-900 block">
                                Leisure
                              </span>
                              <span className="text-[10px] text-slate-500 block">
                                {day.leisureEnabled
                                  ? `${day.leisureSlot || 'Morning'} at leisure.`
                                  : 'Add free leisure time slot'}
                              </span>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={!!day.leisureEnabled}
                              aria-label={`Toggle Leisure for Day ${day.dayNumber}`}
                              onClick={() => {
                                const nextEnabled = !day.leisureEnabled;
                                setItinerary(prev => ({
                                  ...prev,
                                  days: prev.days.map((d, idx) => {
                                    if (idx !== dayIndex) return d;
                                    const updated: ItineraryDay = {
                                      ...d,
                                      leisureEnabled: nextEnabled,
                                      leisureSlot: d.leisureSlot || 'Morning'
                                    };
                                    updated.description = syncShoppingAndLeisureDescription(d.description, updated);
                                    return updated;
                                  })
                                }));
                              }}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
                                day.leisureEnabled ? 'bg-amber-500' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                  day.leisureEnabled ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          {day.leisureEnabled && (
                            <div className="flex items-center gap-1.5 pt-1">
                              {(['Morning', 'Afternoon', 'Evening'] as const).map((slot) => {
                                const active = (day.leisureSlot || 'Morning') === slot;
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => {
                                      setItinerary(prev => ({
                                        ...prev,
                                        days: prev.days.map((d, idx) => {
                                          if (idx !== dayIndex) return d;
                                          const updated: ItineraryDay = {
                                            ...d,
                                            leisureEnabled: true,
                                            leisureSlot: slot
                                          };
                                          updated.description = syncShoppingAndLeisureDescription(d.description, updated);
                                          return updated;
                                        })
                                      }));
                                    }}
                                    className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition ${
                                      active
                                        ? 'bg-amber-500 text-white shadow-2xs'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                  >
                                    {slot}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Day Narrative Description with AI & Re-sync */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between mb-1.5 gap-2">
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-slate-900">
                              Day Sightseeing Description
                            </label>
                            <span className="text-[10px] text-slate-400">
                              (Auto-updates when places or attractions change)
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-1.5">
                            {/* Re-sync Narrative button */}
                            <button
                              type="button"
                              onClick={() => {
                                const freshDesc = generateAutoDayDescription(day, dayIndex, itinerary.days.length, itinerary.includeHotels);
                                handleUpdateDayField(dayIndex, 'description', freshDesc);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
                              title="Re-generate narrative based on selected destination and sights"
                            >
                              <RefreshCw className="w-3 h-3 text-slate-600" />
                              <span>Re-Sync Description</span>
                            </button>

                            {/* AI buttons */}
                            <button
                              type="button"
                              onClick={() => handleGenerateDayAi(dayIndex, 'professional')}
                              disabled={aiLoadingDayId === day.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition disabled:opacity-50"
                            >
                              <Sparkles className="w-3 h-3 text-amber-600" />
                              {aiLoadingDayId === day.id ? 'Writing...' : 'AI Polish'}
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={4}
                          value={day.description}
                          onChange={(e) => handleUpdateDayField(dayIndex, 'description', e.target.value)}
                          onKeyDown={(e) => handleDescriptionKeyDown(e, dayIndex)}
                          placeholder="Factual day narrative..."
                          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 leading-relaxed font-sans"
                        />
                      </div>

                      {/* Hotel & Meals Row */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                        
                        {/* Hotel Selection */}
                        {(() => {
                          const isDepartureActive = Boolean(day.departureDetails?.enabled);

                          if (isDepartureActive) {
                            return (
                              <div className="p-3.5 rounded-xl bg-sky-50/60 border border-dashed border-sky-200 text-xs text-sky-800 flex items-center justify-between col-span-1 md:col-span-2">
                                <div className="flex items-center gap-2">
                                  <Plane className="w-4 h-4 text-sky-600 flex-shrink-0" />
                                  <span>Hotel accommodation <strong>not applicable</strong>: Departure scheduled on this day (No overnight stay).</span>
                                </div>
                              </div>
                            );
                          }

                          if (itinerary.includeHotels === false) {
                            return (
                              <div className="p-3.5 rounded-xl bg-slate-50/70 border border-dashed border-slate-200 text-xs text-slate-500 flex items-center justify-between col-span-1 md:col-span-2">
                                <div className="flex items-center gap-2">
                                  <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                                  <span>Hotels: <strong>Not Included</strong> (Hidden across generated itinerary)</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setItinerary(prev => ({ ...prev, includeHotels: true }))}
                                  className="text-indigo-600 font-semibold hover:underline text-[11px]"
                                >
                                  Turn On
                                </button>
                              </div>
                            );
                          }

                          if (day.excludeHotel) {
                            return (
                              <div className={`p-3.5 rounded-xl bg-amber-50/70 border border-dashed border-amber-300 text-xs text-amber-900 flex items-center justify-between ${itinerary.hotelTiersEnabled ? 'col-span-1 md:col-span-2' : ''}`}>
                                <div className="flex items-center gap-2">
                                  <Building2 className="w-4 h-4 text-amber-600 flex-shrink-0" />
                                  <span>Hotel accommodation: <strong>Excluded for Day {day.dayNumber}</strong> (Hidden in UI & PDF)</span>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-2.5 py-1 rounded-lg border border-amber-300 text-[11px] font-semibold text-amber-900 shadow-2xs hover:bg-amber-50 transition">
                                  <span>Exclude Hotel</span>
                                  <input
                                    type="checkbox"
                                    checked={true}
                                    onChange={(e) => handleToggleDayExcludeHotel(dayIndex, e.target.checked)}
                                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 accent-amber-600 cursor-pointer"
                                  />
                                </label>
                              </div>
                            );
                          }

                          if (itinerary.hotelTiersEnabled) {
                            const enabledTiers = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
                            const isCategoryWise = itinerary.hotelConfigMode === 'category_wise';
                            const enabledCount = (enabledTiers.star3 !== false ? 1 : 0) + (enabledTiers.star4 !== false ? 1 : 0) + (enabledTiers.star5 !== false ? 1 : 0);
                            const tierGridClass = enabledCount === 1 ? 'grid-cols-1' : enabledCount === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3';

                            return (
                            /* Multi-Tiered / Category-Wise Hotel Selection for Day */
                            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 col-span-1 md:col-span-2">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                                <div className="flex items-center gap-2">
                                  <Building2 className="w-4 h-4 text-indigo-600" />
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-bold text-slate-900 block">
                                        {isCategoryWise ? 'Category-Wise Hotel Selection' : 'Multi-Tier Hotel Selection'} for Overnight in {day.overnightLocation}
                                      </span>
                                      <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200">
                                        {isCategoryWise ? 'Category-Wise Options' : 'Multi-Tier'}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-slate-500">
                                      {isCategoryWise
                                        ? 'Provide multiple hotel alternatives (Option 1, 2, 3...) per enabled star category.'
                                        : 'Specify one hotel per enabled star category for comparative client packages.'}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white px-2 py-1 rounded border border-slate-200 shadow-2xs">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(day.excludeHotel)}
                                      onChange={(e) => handleToggleDayExcludeHotel(dayIndex, e.target.checked)}
                                      className="w-3.5 h-3.5 text-amber-600 rounded focus:ring-amber-500 accent-amber-600 cursor-pointer"
                                    />
                                    <span>Exclude Hotel for this Day</span>
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleAutoFillDayHotelTiers(dayIndex)}
                                    className="text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg transition flex items-center gap-1 shadow-2xs"
                                  >
                                    <Sparkles className="w-3 h-3 text-amber-600" />
                                    <span>Auto-Fill from Partners</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuickHotelData({ ...quickHotelData, city: day.overnightLocation });
                                      setQuickHotelModalDayId(day.id);
                                    }}
                                    className="text-[11px] font-bold text-indigo-600 hover:underline px-1"
                                  >
                                    + Add Hotel
                                  </button>
                                </div>
                              </div>

                              <div className={`grid ${tierGridClass} gap-3`}>
                                {/* 3-Star Comfort Tier */}
                                {enabledTiers.star3 !== false && (
                                  <div className="p-3 rounded-lg bg-white border border-amber-200/80 shadow-2xs space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider flex items-center gap-1">
                                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                        3-Star (Comfort)
                                      </span>
                                      {itinerary.selectedHotelTier === '3_star' && (
                                        <span className="text-[9px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">Active Quote</span>
                                      )}
                                    </div>

                                    {/* If Category-Wise Mode: Render multiple options */}
                                     {isCategoryWise ? (
                                      <div className="space-y-2">
                                        {(() => {
                                          const slotInfo = getTierOptionSlots(itinerary, 'threeStar');
                                          const rawList = day.categoryWiseHotels?.threeStar && day.categoryWiseHotels.threeStar.length > 0
                                            ? day.categoryWiseHotels.threeStar
                                            : [day.hotelTiers?.threeStar || { name: '', city: day.overnightLocation, roomCategory: 'Standard Room', mealPlan: 'Breakfast Included (CP)', starCategory: 3 }];
                                          const displayCount = Math.max(slotInfo.count, rawList.length);
                                          return Array.from({ length: displayCount }, (_, i) => rawList[i] || { name: '', city: day.overnightLocation, roomCategory: 'Standard Room', mealPlan: 'Breakfast Included (CP)', starCategory: 3 });
                                        })().map((opt, optIdx) => (
                                          <div key={optIdx} className="p-2 rounded bg-amber-50/40 border border-amber-200/60 space-y-1.5">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[10px] font-extrabold text-amber-900 uppercase">
                                                {itinerary.pricingTiers?.threeStar?.optionLabels?.[optIdx]?.trim() || `Option ${optIdx + 1}`}
                                              </span>
                                              {optIdx > 0 && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleRemoveCategoryWiseHotelOption(dayIndex, 'threeStar', optIdx)}
                                                  className="text-rose-500 hover:text-rose-700 p-0.5"
                                                  title="Remove this option"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              )}
                                            </div>
                                            <select
                                              value={opt.hotelId || ''}
                                              onChange={(e) => {
                                                const sel = hotels.find(h => h.id === e.target.value);
                                                if (sel) {
                                                  handleUpdateCategoryWiseHotelOption(dayIndex, 'threeStar', optIdx, {
                                                    hotelId: sel.id,
                                                    name: sel.name,
                                                    city: sel.city,
                                                    roomCategory: sel.roomCategories[0] || 'Standard / Deluxe Room',
                                                    mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                    starCategory: 3
                                                  });
                                                }
                                              }}
                                              className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none"
                                            >
                                              <option value="">-- Choose 3★ Hotel --</option>
                                              {matchingHotels.map(h => (
                                                <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                              ))}
                                              <optgroup label="Other Hotels">
                                                {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                                  <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                                ))}
                                              </optgroup>
                                            </select>
                                            <input
                                              type="text"
                                              value={opt.name || ''}
                                              onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'threeStar', optIdx, { name: e.target.value })}
                                              placeholder="Hotel Name"
                                              className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded"
                                            />
                                            <div className="grid grid-cols-2 gap-1.5">
                                              <input
                                                type="text"
                                                value={opt.roomCategory || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'threeStar', optIdx, { roomCategory: e.target.value })}
                                                placeholder="Room Category"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                              <input
                                                type="text"
                                                value={opt.mealPlan || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'threeStar', optIdx, { mealPlan: e.target.value })}
                                                placeholder="Meal Plan"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                          </div>
                                        ))}
                                        <button
                                          type="button"
                                          onClick={() => handleAddCategoryWiseHotelOption(dayIndex, 'threeStar')}
                                          className="w-full py-1 rounded border border-dashed border-amber-300 hover:bg-amber-100/60 text-[10px] font-bold text-amber-800 transition flex items-center justify-center gap-1"
                                        >
                                          <Plus className="w-3 h-3 text-amber-700" />
                                          <span>Add 3★ Option</span>
                                        </button>
                                      </div>
                                    ) : (
                                      /* Multi-Tier Single 3★ Selection */
                                      <div className="space-y-2">
                                        <select
                                          value={day.hotelTiers?.threeStar?.hotelId || ''}
                                          onChange={(e) => {
                                            const sel = hotels.find(h => h.id === e.target.value);
                                            if (sel) {
                                              handleUpdateDayHotelTier(dayIndex, 'threeStar', {
                                                hotelId: sel.id,
                                                name: sel.name,
                                                city: sel.city,
                                                roomCategory: sel.roomCategories[0] || 'Standard / Deluxe Room',
                                                mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                starCategory: 3
                                              });
                                            }
                                          }}
                                          className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none"
                                        >
                                          <option value="">-- Choose 3★ Hotel --</option>
                                          {matchingHotels.map(h => (
                                            <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                          ))}
                                          <optgroup label="Other Hotels">
                                            {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                              <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                            ))}
                                          </optgroup>
                                        </select>
                                        <input
                                          type="text"
                                          value={day.hotelTiers?.threeStar?.name || ''}
                                          onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'threeStar', { name: e.target.value })}
                                          placeholder="Hotel Name"
                                          className="w-full px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded"
                                        />
                                        <div className="grid grid-cols-2 gap-1.5">
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.threeStar?.roomCategory || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'threeStar', { roomCategory: e.target.value })}
                                            placeholder="Room Category"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.threeStar?.mealPlan || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'threeStar', { mealPlan: e.target.value })}
                                            placeholder="Meal Plan"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* 4-Star Deluxe Tier */}
                                {enabledTiers.star4 !== false && (
                                  <div className="p-3 rounded-lg bg-white border border-blue-200/80 shadow-2xs space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-black text-blue-800 uppercase tracking-wider flex items-center gap-1">
                                        <Star className="w-3 h-3 text-blue-500 fill-blue-500" />
                                        4-Star (Deluxe)
                                      </span>
                                      {itinerary.selectedHotelTier === '4_star' && (
                                        <span className="text-[9px] font-bold bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded">Active Quote</span>
                                      )}
                                    </div>

                                    {/* If Category-Wise Mode: Render multiple options */}
                                    {isCategoryWise ? (
                                      <div className="space-y-2">
                                        {(() => {
                                          const slotInfo = getTierOptionSlots(itinerary, 'fourStar');
                                          const rawList = day.categoryWiseHotels?.fourStar && day.categoryWiseHotels.fourStar.length > 0
                                            ? day.categoryWiseHotels.fourStar
                                            : [day.hotelTiers?.fourStar || { name: '', city: day.overnightLocation, roomCategory: 'Deluxe Room', mealPlan: 'Breakfast Included (CP)', starCategory: 4 }];
                                          const displayCount = Math.max(slotInfo.count, rawList.length);
                                          return Array.from({ length: displayCount }, (_, i) => rawList[i] || { name: '', city: day.overnightLocation, roomCategory: 'Deluxe Room', mealPlan: 'Breakfast Included (CP)', starCategory: 4 });
                                        })().map((opt, optIdx) => (
                                          <div key={optIdx} className="p-2 rounded bg-blue-50/40 border border-blue-200/60 space-y-1.5">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[10px] font-extrabold text-blue-900 uppercase">
                                                {itinerary.pricingTiers?.fourStar?.optionLabels?.[optIdx]?.trim() || `Option ${optIdx + 1}`}
                                              </span>
                                              {optIdx > 0 && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleRemoveCategoryWiseHotelOption(dayIndex, 'fourStar', optIdx)}
                                                  className="text-rose-500 hover:text-rose-700 p-0.5"
                                                  title="Remove this option"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              )}
                                            </div>
                                            <select
                                              value={opt.hotelId || ''}
                                              onChange={(e) => {
                                                const sel = hotels.find(h => h.id === e.target.value);
                                                if (sel) {
                                                  handleUpdateCategoryWiseHotelOption(dayIndex, 'fourStar', optIdx, {
                                                    hotelId: sel.id,
                                                    name: sel.name,
                                                    city: sel.city,
                                                    roomCategory: sel.roomCategories[0] || 'Deluxe Room',
                                                    mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                    starCategory: 4
                                                  });
                                                }
                                              }}
                                              className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none"
                                            >
                                              <option value="">-- Choose 4★ Hotel --</option>
                                              {matchingHotels.map(h => (
                                                <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                              ))}
                                              <optgroup label="Other Hotels">
                                                {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                                  <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                                ))}
                                              </optgroup>
                                            </select>
                                            <input
                                              type="text"
                                              value={opt.name || ''}
                                              onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fourStar', optIdx, { name: e.target.value })}
                                              placeholder="Hotel Name"
                                              className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded"
                                            />
                                            <div className="grid grid-cols-2 gap-1.5">
                                              <input
                                                type="text"
                                                value={opt.roomCategory || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fourStar', optIdx, { roomCategory: e.target.value })}
                                                placeholder="Room Category"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                              <input
                                                type="text"
                                                value={opt.mealPlan || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fourStar', optIdx, { mealPlan: e.target.value })}
                                                placeholder="Meal Plan"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                          </div>
                                        ))}
                                        <button
                                          type="button"
                                          onClick={() => handleAddCategoryWiseHotelOption(dayIndex, 'fourStar')}
                                          className="w-full py-1 rounded border border-dashed border-blue-300 hover:bg-blue-100/60 text-[10px] font-bold text-blue-800 transition flex items-center justify-center gap-1"
                                        >
                                          <Plus className="w-3 h-3 text-blue-700" />
                                          <span>Add 4★ Option</span>
                                        </button>
                                      </div>
                                    ) : (
                                      /* Multi-Tier Single 4★ Selection */
                                      <div className="space-y-2">
                                        <select
                                          value={day.hotelTiers?.fourStar?.hotelId || ''}
                                          onChange={(e) => {
                                            const sel = hotels.find(h => h.id === e.target.value);
                                            if (sel) {
                                              handleUpdateDayHotelTier(dayIndex, 'fourStar', {
                                                hotelId: sel.id,
                                                name: sel.name,
                                                city: sel.city,
                                                roomCategory: sel.roomCategories[0] || 'Deluxe Room',
                                                mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                starCategory: 4
                                              });
                                            }
                                          }}
                                          className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none"
                                        >
                                          <option value="">-- Choose 4★ Hotel --</option>
                                          {matchingHotels.map(h => (
                                            <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                          ))}
                                          <optgroup label="Other Hotels">
                                            {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                              <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                            ))}
                                          </optgroup>
                                        </select>
                                        <input
                                          type="text"
                                          value={day.hotelTiers?.fourStar?.name || ''}
                                          onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fourStar', { name: e.target.value })}
                                          placeholder="Hotel Name"
                                          className="w-full px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded"
                                        />
                                        <div className="grid grid-cols-2 gap-1.5">
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.fourStar?.roomCategory || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fourStar', { roomCategory: e.target.value })}
                                            placeholder="Room Category"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.fourStar?.mealPlan || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fourStar', { mealPlan: e.target.value })}
                                            placeholder="Meal Plan"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* 5-Star Luxury Tier */}
                                {enabledTiers.star5 !== false && (
                                  <div className="p-3 rounded-lg bg-white border border-purple-200/80 shadow-2xs space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-black text-purple-800 uppercase tracking-wider flex items-center gap-1">
                                        <Star className="w-3 h-3 text-purple-500 fill-purple-500" />
                                        5-Star (Luxury)
                                      </span>
                                      {itinerary.selectedHotelTier === '5_star' && (
                                        <span className="text-[9px] font-bold bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded">Active Quote</span>
                                      )}
                                    </div>

                                    {/* If Category-Wise Mode: Render multiple options */}
                                    {isCategoryWise ? (
                                      <div className="space-y-2">
                                        {(() => {
                                          const slotInfo = getTierOptionSlots(itinerary, 'fiveStar');
                                          const rawList = day.categoryWiseHotels?.fiveStar && day.categoryWiseHotels.fiveStar.length > 0
                                            ? day.categoryWiseHotels.fiveStar
                                            : [day.hotelTiers?.fiveStar || { name: '', city: day.overnightLocation, roomCategory: 'Luxury Suite', mealPlan: 'Breakfast Included (CP)', starCategory: 5 }];
                                          const displayCount = Math.max(slotInfo.count, rawList.length);
                                          return Array.from({ length: displayCount }, (_, i) => rawList[i] || { name: '', city: day.overnightLocation, roomCategory: 'Luxury Suite', mealPlan: 'Breakfast Included (CP)', starCategory: 5 });
                                        })().map((opt, optIdx) => (
                                          <div key={optIdx} className="p-2 rounded bg-purple-50/40 border border-purple-200/60 space-y-1.5">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[10px] font-extrabold text-purple-900 uppercase">
                                                {itinerary.pricingTiers?.fiveStar?.optionLabels?.[optIdx]?.trim() || `Option ${optIdx + 1}`}
                                              </span>
                                              {optIdx > 0 && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleRemoveCategoryWiseHotelOption(dayIndex, 'fiveStar', optIdx)}
                                                  className="text-rose-500 hover:text-rose-700 p-0.5"
                                                  title="Remove this option"
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              )}
                                            </div>
                                            <select
                                              value={opt.hotelId || ''}
                                              onChange={(e) => {
                                                const sel = hotels.find(h => h.id === e.target.value);
                                                if (sel) {
                                                  handleUpdateCategoryWiseHotelOption(dayIndex, 'fiveStar', optIdx, {
                                                    hotelId: sel.id,
                                                    name: sel.name,
                                                    city: sel.city,
                                                    roomCategory: sel.roomCategories[0] || 'Luxury / Palace Suite',
                                                    mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                    starCategory: 5
                                                  });
                                                }
                                              }}
                                              className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded focus:outline-none"
                                            >
                                              <option value="">-- Choose 5★ Hotel --</option>
                                              {matchingHotels.map(h => (
                                                <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                              ))}
                                              <optgroup label="Other Hotels">
                                                {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                                  <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                                ))}
                                              </optgroup>
                                            </select>
                                            <input
                                              type="text"
                                              value={opt.name || ''}
                                              onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fiveStar', optIdx, { name: e.target.value })}
                                              placeholder="Hotel Name"
                                              className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded"
                                            />
                                            <div className="grid grid-cols-2 gap-1.5">
                                              <input
                                                type="text"
                                                value={opt.roomCategory || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fiveStar', optIdx, { roomCategory: e.target.value })}
                                                placeholder="Room Category"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                              <input
                                                type="text"
                                                value={opt.mealPlan || ''}
                                                onChange={(e) => handleUpdateCategoryWiseHotelOption(dayIndex, 'fiveStar', optIdx, { mealPlan: e.target.value })}
                                                placeholder="Meal Plan"
                                                className="px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                                              />
                                            </div>
                                          </div>
                                        ))}
                                        <button
                                          type="button"
                                          onClick={() => handleAddCategoryWiseHotelOption(dayIndex, 'fiveStar')}
                                          className="w-full py-1 rounded border border-dashed border-purple-300 hover:bg-purple-100/60 text-[10px] font-bold text-purple-800 transition flex items-center justify-center gap-1"
                                        >
                                          <Plus className="w-3 h-3 text-purple-700" />
                                          <span>Add 5★ Option</span>
                                        </button>
                                      </div>
                                    ) : (
                                      /* Multi-Tier Single 5★ Selection */
                                      <div className="space-y-2">
                                        <select
                                          value={day.hotelTiers?.fiveStar?.hotelId || ''}
                                          onChange={(e) => {
                                            const sel = hotels.find(h => h.id === e.target.value);
                                            if (sel) {
                                              handleUpdateDayHotelTier(dayIndex, 'fiveStar', {
                                                hotelId: sel.id,
                                                name: sel.name,
                                                city: sel.city,
                                                roomCategory: sel.roomCategories[0] || 'Luxury / Palace Suite',
                                                mealPlan: sel.mealPlans[0] || 'Breakfast Included (CP)',
                                                starCategory: 5
                                              });
                                            }
                                          }}
                                          className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:outline-none"
                                        >
                                          <option value="">-- Choose 5★ Hotel --</option>
                                          {matchingHotels.map(h => (
                                            <option key={h.id} value={h.id}>{h.name} ({h.starCategory}★)</option>
                                          ))}
                                          <optgroup label="Other Hotels">
                                            {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map(h => (
                                              <option key={h.id} value={h.id}>{h.name} ({h.city} · {h.starCategory}★)</option>
                                            ))}
                                          </optgroup>
                                        </select>
                                        <input
                                          type="text"
                                          value={day.hotelTiers?.fiveStar?.name || ''}
                                          onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fiveStar', { name: e.target.value })}
                                          placeholder="Hotel Name"
                                          className="w-full px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded"
                                        />
                                        <div className="grid grid-cols-2 gap-1.5">
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.fiveStar?.roomCategory || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fiveStar', { roomCategory: e.target.value })}
                                            placeholder="Room Category"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                          <input
                                            type="text"
                                            value={day.hotelTiers?.fiveStar?.mealPlan || ''}
                                            onChange={(e) => handleUpdateDayHotelTier(dayIndex, 'fiveStar', { mealPlan: e.target.value })}
                                            placeholder="Meal Plan"
                                            className="px-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                            );
                          }

                          return (
                          /* Standard Single Hotel Selection */
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                                Hotel for Overnight in {day.overnightLocation}
                              </span>
                              <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(day.excludeHotel)}
                                    onChange={(e) => handleToggleDayExcludeHotel(dayIndex, e.target.checked)}
                                    className="w-3.5 h-3.5 text-amber-600 rounded focus:ring-amber-500 accent-amber-600 cursor-pointer"
                                  />
                                  <span>Exclude Hotel</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickHotelData({
                                      ...quickHotelData,
                                      city: day.overnightLocation
                                    });
                                    setQuickHotelModalDayId(day.id);
                                  }}
                                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                                >
                                  + Add New Hotel
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <select
                                value={day.hotel?.hotelId || ''}
                                onChange={(e) => {
                                  if (!e.target.value) {
                                    handleUpdateDayField(dayIndex, 'hotel', undefined);
                                    return;
                                  }
                                  const selectedHotel = hotels.find(h => h.id === e.target.value);
                                  if (selectedHotel) {
                                    handleUpdateDayField(dayIndex, 'hotel', {
                                      hotelId: selectedHotel.id,
                                      name: selectedHotel.name,
                                      city: selectedHotel.city,
                                      roomCategory: selectedHotel.roomCategories[0] || 'Deluxe Room',
                                      mealPlan: selectedHotel.mealPlans[0] || 'Breakfast Included (CP)',
                                      starCategory: selectedHotel.starCategory
                                    });
                                  }
                                }}
                                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none"
                              >
                                <option value="">-- Select Hotel for {day.overnightLocation} --</option>
                                {matchingHotels.length > 0 && (
                                  <optgroup label={`Partner Hotels in ${day.overnightLocation}`}>
                                    {matchingHotels.map((h) => (
                                      <option key={h.id} value={h.id}>
                                        {h.name} ({h.starCategory}★) - {h.partnershipStatus}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                <optgroup label="Other Destination Hotels">
                                  {hotels.filter(h => h.city.toLowerCase() !== day.overnightLocation.toLowerCase()).map((h) => (
                                    <option key={h.id} value={h.id}>
                                      {h.name} ({h.city} · {h.starCategory}★)
                                    </option>
                                  ))}
                                </optgroup>
                              </select>

                              <input
                                type="text"
                                value={day.hotel?.name || ''}
                                onChange={(e) => {
                                  const nameVal = e.target.value;
                                  if (!nameVal.trim() && !day.hotel?.hotelId) {
                                    handleUpdateDayField(dayIndex, 'hotel', undefined);
                                  } else {
                                    handleUpdateDayField(dayIndex, 'hotel', {
                                      ...(day.hotel || {
                                        city: day.overnightLocation,
                                        roomCategory: 'Deluxe Room',
                                        mealPlan: 'Breakfast Included (CP)',
                                        starCategory: 4
                                      }),
                                      name: nameVal
                                    });
                                  }
                                }}
                                placeholder={`Or type custom hotel name in ${day.overnightLocation}...`}
                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-medium text-slate-800 focus:outline-none focus:border-indigo-400"
                              />

                              {day.hotel && (
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <input
                                    type="text"
                                    value={day.hotel.roomCategory}
                                    onChange={(e) => {
                                      const updated = { ...day.hotel!, roomCategory: e.target.value };
                                      handleUpdateDayField(dayIndex, 'hotel', updated);
                                    }}
                                    placeholder="Room Category"
                                    className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                                  />
                                  <input
                                    type="text"
                                    value={day.hotel.mealPlan}
                                    onChange={(e) => {
                                      const updated = { ...day.hotel!, mealPlan: e.target.value };
                                      handleUpdateDayField(dayIndex, 'hotel', updated);
                                    }}
                                    placeholder="Meal Plan"
                                    className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                                  />
                                </div>
                              )}

                              {matchingHotels.length === 0 && (
                                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                                  <span>No local partner hotels registered in {day.overnightLocation} yet.</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuickHotelData({
                                        ...quickHotelData,
                                        city: day.overnightLocation
                                      });
                                      setQuickHotelModalDayId(day.id);
                                    }}
                                    className="text-indigo-600 font-semibold hover:underline text-[11px]"
                                  >
                                    + Register hotel now
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          );
                        })()}

                        {/* Meals Selection */}
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Utensils className="w-3.5 h-3.5 text-amber-600" />
                            Meal Inclusions for Day {day.dayNumber}
                          </span>

                          <div className="flex items-center gap-4 text-xs">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={day.meals.breakfast}
                                onChange={(e) => {
                                  const updatedMeals = { ...day.meals, breakfast: e.target.checked };
                                  handleUpdateDayField(dayIndex, 'meals', updatedMeals);
                                }}
                                className="w-3.5 h-3.5 rounded text-amber-600"
                              />
                              <span>Breakfast</span>
                            </label>

                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={day.meals.lunch}
                                onChange={(e) => {
                                  const updatedMeals = { ...day.meals, lunch: e.target.checked };
                                  handleUpdateDayField(dayIndex, 'meals', updatedMeals);
                                }}
                                className="w-3.5 h-3.5 rounded text-amber-600"
                              />
                              <span>Lunch</span>
                            </label>

                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={day.meals.dinner}
                                onChange={(e) => {
                                  const updatedMeals = { ...day.meals, dinner: e.target.checked };
                                  handleUpdateDayField(dayIndex, 'meals', updatedMeals);
                                }}
                                className="w-3.5 h-3.5 rounded text-amber-600"
                              />
                              <span>Dinner</span>
                            </label>
                          </div>

                          <input
                            type="text"
                            value={day.meals.note || ''}
                            onChange={(e) => {
                              const updatedMeals = { ...day.meals, note: e.target.value };
                              handleUpdateDayField(dayIndex, 'meals', updatedMeals);
                            }}
                            placeholder="e.g. Breakfast at hotel, dinner at leisure"
                            className="w-full px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md"
                          />
                        </div>

                      </div>

                    </div>
                  </div>

                  {/* Add Day Button AFTER Each Day */}
                  <div className="flex justify-center py-1">
                    <button
                      type="button"
                      onClick={() => handleAddDayAfter(dayIndex)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-dashed border-amber-400 bg-amber-50/70 hover:bg-amber-100 text-amber-950 font-bold text-xs shadow-2xs transition active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-600" />
                      <span>+ Add Day After Day {day.dayNumber}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition text-center"
            >
              ← Back to Pax & Vehicle
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(4)}
              className="w-full sm:w-auto px-6 py-2.5 sm:py-2 text-xs font-semibold text-white bg-[#151521] hover:bg-[#26214F] rounded-lg shadow-sm transition text-center"
            >
              Proceed to Inclusions & Notes →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 4: Inclusions, Exclusions & Special Notes */}
      {/* ========================================================================= */}
      {activeStep === 4 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Step 4 — Inclusions, Exclusions & Important Terms</h2>
            <p className="text-xs text-slate-500">Curate contractual inclusions, exclusions, and destination-specific alerts.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Inclusions */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Tour Inclusions
              </span>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {(Array.isArray(itinerary.inclusions) ? itinerary.inclusions : []).map((item, idx, arr) => (
                  <div key={idx} className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs">
                    <div className="flex flex-col gap-0.5 text-slate-400">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveInclusion(idx, idx - 1)}
                        className="p-0.5 rounded hover:text-slate-700 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => handleMoveInclusion(idx, idx + 1)}
                        className="p-0.5 rounded hover:text-slate-700 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const copy = [...(Array.isArray(itinerary.inclusions) ? itinerary.inclusions : [])];
                        copy[idx] = e.target.value;
                        setItinerary(prev => ({ ...prev, inclusions: copy }));
                      }}
                      className="flex-1 bg-transparent focus:outline-none text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const copy = (Array.isArray(itinerary.inclusions) ? itinerary.inclusions : []).filter((_, i) => i !== idx);
                        setItinerary(prev => ({ ...prev, inclusions: copy }));
                      }}
                      className="text-slate-300 hover:text-rose-600 p-1"
                      title="Remove inclusion"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setItinerary(prev => ({ ...prev, inclusions: [...(Array.isArray(prev.inclusions) ? prev.inclusions : []), 'New inclusion'] }))}
                className="text-xs font-bold text-amber-600 hover:underline"
              >
                + Add Another Inclusion
              </button>
            </div>

            {/* Exclusions */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Tour Exclusions
              </span>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {(Array.isArray(itinerary.exclusions) ? itinerary.exclusions : []).map((item, idx, arr) => (
                  <div key={idx} className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs">
                    <div className="flex flex-col gap-0.5 text-slate-400">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveExclusion(idx, idx - 1)}
                        className="p-0.5 rounded hover:text-slate-700 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => handleMoveExclusion(idx, idx + 1)}
                        className="p-0.5 rounded hover:text-slate-700 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <X className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const copy = [...(Array.isArray(itinerary.exclusions) ? itinerary.exclusions : [])];
                        copy[idx] = e.target.value;
                        setItinerary(prev => ({ ...prev, exclusions: copy }));
                      }}
                      className="flex-1 bg-transparent focus:outline-none text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const copy = (Array.isArray(itinerary.exclusions) ? itinerary.exclusions : []).filter((_, i) => i !== idx);
                        setItinerary(prev => ({ ...prev, exclusions: copy }));
                      }}
                      className="text-slate-300 hover:text-rose-600 p-1"
                      title="Remove exclusion"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setItinerary(prev => ({ ...prev, exclusions: [...(Array.isArray(prev.exclusions) ? prev.exclusions : []), 'New exclusion'] }))}
                className="text-xs font-bold text-amber-600 hover:underline"
              >
                + Add Another Exclusion
              </button>
            </div>

          </div>

          {/* Special Notes & Destination Reminders */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-900">
              Special Notes, Advisories & Hotel Terms
            </label>
            <p className="text-[11px] text-slate-500">
              Examples: &quot;Taj Mahal is closed every Friday&quot;, &quot;Early check-in subject to hotel availability&quot;, &quot;Carry original passport or voter ID&quot;.
            </p>
            <textarea
              rows={4}
              value={itinerary.specialNotes}
              onChange={(e) => setItinerary(prev => ({ ...prev, specialNotes: e.target.value }))}
              placeholder="Important tour notes for clients..."
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveStep(3)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition text-center"
            >
              ← Back to Day Builder
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(5)}
              className="w-full sm:w-auto px-6 py-2.5 sm:py-2 text-xs font-semibold text-white bg-[#151521] hover:bg-[#26214F] rounded-lg shadow-sm transition text-center"
            >
              Proceed to Pricing & Ledger →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 5: Cover Image, Pricing & Commercials */}
      {/* ========================================================================= */}
      {activeStep === 5 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Step 5 — Cover Photo, Commercials & Payment Ledger</h2>
            <p className="text-xs text-slate-500">Configure the Page 1 itinerary cover photo, set tour package commercials, and record payment deposits.</p>
          </div>

          {/* First Page Main Cover Photo (Hero Image) */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-600" />
                  First Page Main Cover Photo (Hero Banner)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Customize the primary hero photo displayed on the cover of the client itinerary proposal (Page 1).
                </p>
              </div>
              {itinerary.coverImage && (
                <button
                  type="button"
                  onClick={() => setItinerary(prev => ({ ...prev, coverImage: '' }))}
                  className="text-[11px] font-semibold text-slate-600 hover:text-amber-700 underline text-left sm:text-right"
                >
                  Reset to Auto-Selected Tour Sight
                </button>
              )}
            </div>

            {/* Current Cover Preview & Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              {/* Preview Box */}
              <div className="relative rounded-xl overflow-hidden border-2 border-slate-300 bg-slate-900 shadow-sm aspect-video group flex flex-col justify-end">
                <SafeImage src={itinerary.coverImage} alt="Cover Hero Preview" className="w-full h-full object-cover transition duration-300 group-hover:scale-105 absolute inset-0" />
                <div className="relative z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 pt-6">
                  <span className="text-[9px] font-extrabold text-amber-300 tracking-wider uppercase block">
                    Page 1 Main Cover Image
                  </span>
                  <span className="text-xs font-semibold text-white truncate block">
                    {itinerary.tourName || 'Tour Itinerary'}
                  </span>
                </div>
              </div>

              {/* URL & Upload Inputs */}
              <div className="md:col-span-2 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom Image Link or Upload
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={itinerary.coverImage || ''}
                      onChange={(e) => setItinerary(prev => ({ ...prev, coverImage: e.target.value }))}
                      placeholder="Paste image URL (https://...)"
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    />
                    <label className="cursor-pointer px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (uploadEvent) => {
                              if (uploadEvent.target?.result) {
                                setItinerary(prev => ({ ...prev, coverImage: uploadEvent.target!.result as string }));
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Quick Pick: Tour Itinerary Attractions */}
                {tourAttractionPhotos.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-slate-700 block mb-1.5">
                      Pick from Your Itinerary Sights & Monuments:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {tourAttractionPhotos.map(att => {
                        const isSelected = itinerary.coverImage === att.image;
                        return (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setItinerary(prev => ({ ...prev, coverImage: att.image }))}
                            className={`flex items-center gap-2 p-1 pr-2.5 rounded-lg border text-left transition ${
                              isSelected
                                ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <SafeImage src={att.image} alt={att.name} className="w-8 h-8 rounded object-cover flex-shrink-0" />
                            <div className="truncate max-w-[130px]">
                              <span className="block text-[10px] font-bold text-slate-800 truncate">{att.name}</span>
                              <span className="block text-[9px] text-slate-500 truncate">{att.destinationName}</span>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 ml-auto" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Popular Iconic India Presets */}
                <div>
                  <span className="text-[11px] font-bold text-slate-700 block mb-1.5">
                    Or Choose from Iconic Indian Landmark Presets:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {COVER_IMAGE_PRESETS.map(preset => {
                      const isSelected = itinerary.coverImage === preset.image;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => setItinerary(prev => ({ ...prev, coverImage: preset.image }))}
                          className={`text-[10px] px-2.5 py-1 rounded-md border font-medium transition flex items-center gap-1 ${
                            isSelected
                              ? 'bg-[#151521] text-amber-300 border-[#151521] font-bold shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                          }`}
                        >
                          {isSelected && <Check className="w-2.5 h-2.5 text-amber-300" />}
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Search & Select from All Pre-Loaded Destinations & Monuments */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Search className="w-3.5 h-3.5 text-amber-600" />
                        Search Pre-Loaded Destinations & Monuments ({allCatalogPhotos.length}+ Photos)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Search and pick from authentic monuments, palaces, forts, temples, and landscape photos.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCoverPhotoModalOpen(true)}
                      className="text-[11px] font-semibold text-amber-800 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 self-start sm:self-auto shadow-2xs"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-amber-700" />
                      <span>Open Full Photo Library</span>
                    </button>
                  </div>

                  {/* Search & Filter Controls */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={coverPhotoSearchQuery}
                        onChange={(e) => {
                          setCoverPhotoSearchQuery(e.target.value);
                          setVisibleCatalogLimit(12);
                        }}
                        placeholder="Search monuments or destinations (e.g. Taj Mahal, Qutub, Jaipur, Fort, Beach, Lake, Delhi)..."
                        className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                      />
                      {coverPhotoSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setCoverPhotoSearchQuery('')}
                          className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <select
                      value={coverPhotoDestFilter}
                      onChange={(e) => {
                        setCoverPhotoDestFilter(e.target.value);
                        setVisibleCatalogLimit(12);
                      }}
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="ALL">All Destinations ({allCatalogPhotos.length})</option>
                      {uniqueDestNames.map(dName => (
                        <option key={dName} value={dName}>{dName}</option>
                      ))}
                    </select>

                    <div className="flex gap-1 bg-slate-200/70 p-0.5 rounded-lg text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => { setCoverPhotoTypeFilter('ALL'); setVisibleCatalogLimit(12); }}
                        className={`px-2 py-1 rounded-md transition ${
                          coverPhotoTypeFilter === 'ALL'
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCoverPhotoTypeFilter('monument'); setVisibleCatalogLimit(12); }}
                        className={`px-2 py-1 rounded-md transition ${
                          coverPhotoTypeFilter === 'monument'
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Monuments
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCoverPhotoTypeFilter('destination'); setVisibleCatalogLimit(12); }}
                        className={`px-2 py-1 rounded-md transition ${
                          coverPhotoTypeFilter === 'destination'
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Destinations
                      </button>
                    </div>
                  </div>

                  {/* Photo Cards Grid */}
                  {filteredCatalogPhotos.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-white rounded-xl border border-dashed border-slate-200">
                      No photos found matching &quot;{coverPhotoSearchQuery}&quot;. Try a different search term or select &quot;All Destinations&quot;.
                    </div>
                  ) : (
                    <div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {filteredCatalogPhotos.slice(0, visibleCatalogLimit).map(item => {
                          const isSelected = itinerary.coverImage === item.image;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setItinerary(prev => ({ ...prev, coverImage: item.image }))}
                              className={`group relative text-left rounded-xl overflow-hidden border transition bg-white shadow-2xs flex flex-col ${
                                isSelected
                                  ? 'border-amber-500 ring-2 ring-amber-400 bg-amber-50/50'
                                  : 'border-slate-200 hover:border-amber-300 hover:shadow-xs'
                              }`}
                            >
                              <div className="relative aspect-video w-full bg-slate-100 overflow-hidden">
                                <SafeImage src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover transition duration-300 group-hover:scale-105" />
                                {item.unesco && (
                                  <span className="absolute top-1 left-1 bg-amber-500 text-slate-950 font-black text-[7px] px-1 py-0.5 rounded shadow-2xs leading-none">
                                    UNESCO
                                  </span>
                                )}
                                <span className="absolute top-1 right-1 bg-slate-900/75 backdrop-blur-2xs text-white text-[7px] font-semibold px-1 py-0.5 rounded leading-none">
                                  {item.type === 'monument' ? 'Site' : 'Place'}
                                </span>
                                {isSelected && (
                                  <div className="absolute inset-0 bg-amber-500/25 flex items-center justify-center">
                                    <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                                      <Check className="w-3 h-3 text-slate-950 stroke-[3]" /> Selected
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="p-1.5 flex-1 flex flex-col justify-between">
                                <span className="text-[10px] font-bold text-slate-800 line-clamp-1 group-hover:text-amber-700" title={item.name}>
                                  {item.name}
                                </span>
                                <span className="text-[9px] text-slate-500 truncate" title={item.subtitle}>
                                  {item.subtitle}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {filteredCatalogPhotos.length > visibleCatalogLimit && (
                        <div className="pt-2 flex justify-center">
                          <button
                            type="button"
                            onClick={() => setVisibleCatalogLimit(prev => prev + 16)}
                            className="text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-4 py-1.5 rounded-lg transition"
                          >
                            Show More Photos (Showing {visibleCatalogLimit} of {filteredCatalogPhotos.length})
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Cost Visibility Toggle */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-slate-900 block">
                Show Commercial Price in Client Itinerary
              </span>
              <span className="text-[11px] text-slate-500">
                Turn off if providing a route plan only without commercial quotes.
              </span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={itinerary.showCostInItinerary}
                onChange={(e) => setItinerary(prev => ({ ...prev, showCostInItinerary: e.target.checked }))}
                className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
              />
              <span className="text-xs font-semibold text-slate-800">
                {itinerary.showCostInItinerary ? 'Price Enabled' : 'Price Hidden'}
              </span>
            </label>
          </div>

          {itinerary.showCostInItinerary && (
            <div className="space-y-6">

              {/* Currency Selector */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Proposal & Voucher Currency
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Select the currency used across pricing inputs, preview, PDF/PPT exports, and travel vouchers.
                  </span>
                </div>
                <select
                  aria-label="Proposal Currency"
                  value={itinerary.currency || 'INR'}
                  onChange={(e) => {
                    const selected = CURRENCY_OPTIONS.find(c => c.code === e.target.value) || CURRENCY_OPTIONS[0];
                    setItinerary(prev => ({
                      ...prev,
                      currency: selected.code,
                      currencySymbol: selected.symbol,
                    }));
                  }}
                  className="px-3 py-2 text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 min-w-[200px]"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Itemized / Component Price Split Toggle */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Itemized Component Price Split in Proposal
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                      Hotel + Car + Flight
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    When enabled, the client proposal displays a line-by-line itemized breakdown of enabled components (Hotel, Car/Vehicle, Flight).
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                  <input
                    type="checkbox"
                    checked={itinerary.itemizedPriceSplit ?? false}
                    onChange={(e) => handleToggleItemizedSplit(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    {itinerary.itemizedPriceSplit ? 'Itemized Split On' : 'Lump Sum Only'}
                  </span>
                </label>
              </div>

              {/* Multi-Tiered & Category-Wise Package Pricing Matrix (If hotel tiers enabled) */}
              {itinerary.hotelTiersEnabled && (() => {
                const enabledTiers = itinerary.enabledHotelTiers || { star3: true, star4: true, star5: true };
                const currSym = itinerary.currencySymbol || '₹';
                const currCode = itinerary.currency || 'INR';
                const isCategoryWise = itinerary.hotelConfigMode === 'category_wise';
                const availableQuoteTiers = (['3_star', '4_star', '5_star'] as HotelStarTier[]).filter(t => {
                  if (t === '3_star') return enabledTiers.star3 !== false;
                  if (t === '4_star') return enabledTiers.star4 !== false;
                  if (t === '5_star') return enabledTiers.star5 !== false;
                  return true;
                });
                const enabledCount = (enabledTiers.star3 !== false ? 1 : 0) + (enabledTiers.star4 !== false ? 1 : 0) + (enabledTiers.star5 !== false ? 1 : 0);
                const pricingGridClass = enabledCount === 1 ? 'grid-cols-1' : enabledCount === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3';

                const tierMetaList: Array<{
                  tierKey: 'threeStar' | 'fourStar' | 'fiveStar';
                  starTier: HotelStarTier;
                  title: string;
                  shortStar: string;
                  enabled: boolean;
                  activeCardBorder: string;
                  activeBadgeClass: string;
                  starIconClass: string;
                  titleTextClass: string;
                  focusRingClass: string;
                  optionActiveClass: string;
                  optionButtonClass: string;
                }> = [
                  {
                    tierKey: 'threeStar',
                    starTier: '3_star',
                    title: '3-Star Comfort Package',
                    shortStar: '3★',
                    enabled: enabledTiers.star3 !== false,
                    activeCardBorder: 'border-amber-500 bg-amber-50/30 shadow-md ring-2 ring-amber-400/40',
                    activeBadgeClass: 'bg-amber-500 text-slate-950',
                    starIconClass: 'text-amber-500 fill-amber-500',
                    titleTextClass: 'text-amber-900',
                    focusRingClass: 'focus:ring-amber-500',
                    optionActiveClass: 'border-amber-500 bg-amber-50/60 shadow-sm',
                    optionButtonClass: 'bg-amber-500 text-slate-950',
                  },
                  {
                    tierKey: 'fourStar',
                    starTier: '4_star',
                    title: '4-Star Deluxe Package',
                    shortStar: '4★',
                    enabled: enabledTiers.star4 !== false,
                    activeCardBorder: 'border-blue-500 bg-blue-50/30 shadow-md ring-2 ring-blue-400/40',
                    activeBadgeClass: 'bg-blue-600 text-white',
                    starIconClass: 'text-blue-500 fill-blue-500',
                    titleTextClass: 'text-blue-900',
                    focusRingClass: 'focus:ring-blue-500',
                    optionActiveClass: 'border-blue-500 bg-blue-50/60 shadow-sm',
                    optionButtonClass: 'bg-blue-600 text-white',
                  },
                  {
                    tierKey: 'fiveStar',
                    starTier: '5_star',
                    title: '5-Star Luxury Package',
                    shortStar: '5★',
                    enabled: enabledTiers.star5 !== false,
                    activeCardBorder: 'border-purple-500 bg-purple-50/30 shadow-md ring-2 ring-purple-400/40',
                    activeBadgeClass: 'bg-purple-600 text-white',
                    starIconClass: 'text-purple-500 fill-purple-500',
                    titleTextClass: 'text-purple-900',
                    focusRingClass: 'focus:ring-purple-500',
                    optionActiveClass: 'border-purple-500 bg-purple-50/60 shadow-sm',
                    optionButtonClass: 'bg-purple-600 text-white',
                  },
                ];

                return (
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50/50 via-white to-slate-50 border border-amber-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 pb-3">
                      <div>
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                          <Layers className="w-4 h-4 text-amber-600" />
                          {isCategoryWise ? 'Category-Wise & Tiered Package Pricing' : 'Multi-Tiered Package Pricing Matrix'}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {isCategoryWise
                            ? 'Enter one package rate per category option under each enabled star tier. Select an option to set the active proposal quote.'
                            : 'Set comparative quotes for each enabled star rating tier. Clicking a tier selects it as the active proposal quote.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-amber-200 text-xs flex-wrap">
                        <span className="text-[10px] font-bold text-slate-500 px-1.5">Active Quote:</span>
                        {availableQuoteTiers.map(t => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => handleSelectHotelTier(t)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-xs transition ${
                              itinerary.selectedHotelTier === t
                                ? 'bg-[#151521] text-amber-300 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                          >
                            {t === '3_star' ? '3★ Comfort' : t === '4_star' ? '4★ Deluxe' : '5★ Luxury'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className={`grid ${pricingGridClass} gap-4`}>
                      {tierMetaList.filter(tm => tm.enabled).map(tm => {
                        const slotInfo = getTierOptionSlots(itinerary, tm.tierKey);
                        const hasMultipleOptions = isCategoryWise && slotInfo.count > 1;
                        const activeOptIdx = itinerary.pricingTiers?.[tm.tierKey]?.activeOptionIndex ?? 0;
                        const isTierSelected = itinerary.selectedHotelTier === tm.starTier;

                        return (
                          <div
                            key={tm.tierKey}
                            className={`p-4 rounded-xl border-2 transition ${
                              isTierSelected
                                ? tm.activeCardBorder
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3 gap-2">
                              <span className={`font-black text-xs ${tm.titleTextClass} flex items-center gap-1`}>
                                <Star className={`w-3.5 h-3.5 ${tm.starIconClass}`} />
                                {tm.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSelectHotelTier(tm.starTier)}
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded shrink-0 ${
                                  isTierSelected
                                    ? tm.activeBadgeClass
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {isTierSelected ? '✓ Active Quote' : 'Set Active'}
                              </button>
                            </div>

                            {hasMultipleOptions ? (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-1 gap-2">
                                  {slotInfo.labels.map((optLabel, optIdx) => {
                                    const optPrice =
                                      itinerary.pricingTiers?.[tm.tierKey]?.optionPrices?.[`opt-${optIdx}`] ??
                                      (optIdx === 0 ? (itinerary.pricingTiers?.[tm.tierKey]?.totalCost || 0) : 0);
                                    const isOptionActive = isTierSelected && activeOptIdx === optIdx;

                                    return (
                                      <div
                                        key={optIdx}
                                        className={`p-2.5 rounded-lg border transition ${
                                          isOptionActive
                                            ? tm.optionActiveClass
                                            : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[#151521] text-amber-300 shrink-0">
                                              {tm.shortStar} · OPT {optIdx + 1}
                                            </span>
                                            <span className="text-xs font-bold text-slate-900 truncate">
                                              {optLabel}
                                            </span>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => handleSelectCategoryOption(tm.tierKey, optIdx, optPrice)}
                                            className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                              isOptionActive
                                                ? tm.optionButtonClass
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                          >
                                            {isOptionActive ? 'Active' : 'Use'}
                                          </button>
                                        </div>
                                        <div className="relative">
                                          <span className="absolute left-2.5 top-1.5 font-bold text-slate-400 text-xs">{currSym}</span>
                                          <input
                                            type="number"
                                            min="0"
                                            step="500"
                                            value={optPrice}
                                            onChange={(e) => handleCategoryOptionPriceChange(tm.tierKey, optIdx, parseFloat(e.target.value) || 0)}
                                            className={`w-full pl-7 pr-2 py-1.5 text-sm font-black bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 ${tm.focusRingClass}`}
                                          />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                {itinerary.itemizedPriceSplit && (
                                  <div className="space-y-2 pt-2 border-t border-slate-200 text-xs">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                                        Transport & Logistics Rate ({currSym})
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        step="500"
                                        value={itinerary.pricingTiers?.[tm.tierKey]?.transportCost ?? 0}
                                        onChange={(e) => handleTierPricingChange(tm.tierKey, 'transportCost', parseFloat(e.target.value) || 0)}
                                        className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Total {tm.shortStar} Package Rate ({currCode})
                                  </label>
                                  <div className="relative">
                                    <span className="absolute left-2.5 top-1.5 font-bold text-slate-400 text-xs">{currSym}</span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="500"
                                      value={itinerary.pricingTiers?.[tm.tierKey]?.totalCost || 0}
                                      onChange={(e) => handleTierPricingChange(tm.tierKey, 'totalCost', parseFloat(e.target.value) || 0)}
                                      className={`w-full pl-7 pr-2 py-1.5 text-sm font-black bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-1 ${tm.focusRingClass}`}
                                    />
                                  </div>
                                </div>

                                {itinerary.itemizedPriceSplit && (
                                  <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                                    <div>
                                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                                        Transport & Logistics Rate ({currSym})
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        step="500"
                                        value={itinerary.pricingTiers?.[tm.tierKey]?.transportCost ?? 0}
                                        onChange={(e) => handleTierPricingChange(tm.tierKey, 'transportCost', parseFloat(e.target.value) || 0)}
                                        className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                                        Accommodation Rate ({currSym})
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        step="500"
                                        value={itinerary.pricingTiers?.[tm.tierKey]?.accommodationCost ?? 0}
                                        onChange={(e) => handleTierPricingChange(tm.tierKey, 'accommodationCost', parseFloat(e.target.value) || 0)}
                                        className="w-full px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Lump Sum Pricing / Cost Calculation Components (Hotel, Car/Vehicle, Flight) */}
              {!itinerary.hotelTiersEnabled && Boolean(itinerary.itemizedPriceSplit) && (() => {
                const comps: LumpSumPricingComponents = {
                  hotel: itinerary.lumpSumComponents?.hotel !== false,
                  car: itinerary.lumpSumComponents?.car !== false,
                  flight: itinerary.lumpSumComponents?.flight ?? Boolean(itinerary.flightRate && itinerary.flightRate > 0),
                };

                const activeCount = (comps.hotel ? 1 : 0) + (comps.car ? 1 : 0) + (comps.flight ? 1 : 0);

                return (
                  <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Calculator className="w-4 h-4 text-amber-500" />
                          <h4 className="text-sm font-black text-slate-900">
                            Lump Sum Cost Calculation Components
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            {activeCount} of 3 Included
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Toggle components on or off to include or exclude each item from the total package calculation and client proposal.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1 rounded-xl self-start sm:self-auto">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400">Included:</span>
                        <span className="text-slate-800">
                          {[
                            comps.hotel ? 'Hotel' : null,
                            comps.car ? 'Car' : null,
                            comps.flight ? 'Flight' : null
                          ].filter(Boolean).join(' + ') || 'None'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* HOTEL COMPONENT */}
                      <div className={`p-4 rounded-xl border transition-all ${
                        comps.hotel
                          ? 'bg-indigo-50/30 border-indigo-200 ring-1 ring-indigo-400/30'
                          : 'bg-slate-50/70 border-slate-200 opacity-75'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                            Hotel
                          </span>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                              comps.hotel ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-200 text-slate-600'
                            }`}>
                              {comps.hotel ? 'Included' : 'Excluded'}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={comps.hotel}
                              aria-label="Include Hotel in Lump Sum"
                              onClick={() => handleToggleLumpSumComponent('hotel', !comps.hotel)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 ${
                                comps.hotel ? 'bg-indigo-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                  comps.hotel ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-500 mb-2">
                          Hotel lodging, room stays & meal plans
                        </p>

                        {comps.hotel ? (
                          <div className="relative">
                            <span className="absolute left-3 top-2 font-bold text-slate-400">{itinerary.currencySymbol || '₹'}</span>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={itinerary.accommodationRate ?? 0}
                              onChange={(e) => handleAccommodationRateChange(parseFloat(e.target.value) || 0)}
                              className="w-full pl-9 pr-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              placeholder="0"
                            />
                          </div>
                        ) : (
                          <div className="py-2 px-3 rounded-lg bg-slate-100 border border-dashed border-slate-300 text-center text-xs font-semibold text-slate-400">
                            Excluded from total ({itinerary.currencySymbol || '₹'}0)
                          </div>
                        )}
                      </div>

                      {/* CAR / VEHICLE COMPONENT */}
                      <div className={`p-4 rounded-xl border transition-all ${
                        comps.car
                          ? 'bg-blue-50/30 border-blue-200 ring-1 ring-blue-400/30'
                          : 'bg-slate-50/70 border-slate-200 opacity-75'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Car className="w-3.5 h-3.5 text-blue-600" />
                            Car / Vehicle
                          </span>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                              comps.car ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-600'
                            }`}>
                              {comps.car ? 'Included' : 'Excluded'}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={comps.car}
                              aria-label="Include Car / Vehicle in Lump Sum"
                              onClick={() => handleToggleLumpSumComponent('car', !comps.car)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${
                                comps.car ? 'bg-blue-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                  comps.car ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-500 mb-2">
                          Private cab, chauffeur, fuel, toll & sightseeing
                        </p>

                        {comps.car ? (
                          <div className="relative">
                            <span className="absolute left-3 top-2 font-bold text-slate-400">{itinerary.currencySymbol || '₹'}</span>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={itinerary.transportRate ?? 0}
                              onChange={(e) => handleTransportRateChange(parseFloat(e.target.value) || 0)}
                              className="w-full pl-9 pr-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="0"
                            />
                          </div>
                        ) : (
                          <div className="py-2 px-3 rounded-lg bg-slate-100 border border-dashed border-slate-300 text-center text-xs font-semibold text-slate-400">
                            Excluded from total ({itinerary.currencySymbol || '₹'}0)
                          </div>
                        )}
                      </div>

                      {/* FLIGHT COMPONENT */}
                      <div className={`p-4 rounded-xl border transition-all ${
                        comps.flight
                          ? 'bg-sky-50/30 border-sky-200 ring-1 ring-sky-400/30'
                          : 'bg-slate-50/70 border-slate-200 opacity-75'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Plane className="w-3.5 h-3.5 text-sky-600" />
                            Flight
                          </span>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                              comps.flight ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-600'
                            }`}>
                              {comps.flight ? 'Included' : 'Excluded'}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={comps.flight}
                              aria-label="Include Flight in Lump Sum"
                              onClick={() => handleToggleLumpSumComponent('flight', !comps.flight)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1 ${
                                comps.flight ? 'bg-sky-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                  comps.flight ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-500 mb-2">
                          Flight tickets, air taxes & flight bookings
                        </p>

                        {comps.flight ? (
                          <div className="relative">
                            <span className="absolute left-3 top-2 font-bold text-slate-400">{itinerary.currencySymbol || '₹'}</span>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={itinerary.flightRate ?? 0}
                              onChange={(e) => handleFlightRateChange(parseFloat(e.target.value) || 0)}
                              className="w-full pl-9 pr-3 py-2 text-sm font-bold bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                              placeholder="0"
                            />
                          </div>
                        ) : (
                          <div className="py-2 px-3 rounded-lg bg-slate-100 border border-dashed border-slate-300 text-center text-xs font-semibold text-slate-400">
                            Excluded from total ({itinerary.currencySymbol || '₹'}0)
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Active Financial Inputs & Payment Ledger */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                {/* Total Cost */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Total Package Price ({itinerary.currency || 'INR'})
                    </label>
                    {itinerary.hotelTiersEnabled && (
                      <span className="text-[10px] font-bold text-amber-700">
                        {itinerary.selectedHotelTier === '3_star' ? '3★' : itinerary.selectedHotelTier === '5_star' ? '5★' : '4★'} Active
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2 font-bold text-slate-400">{itinerary.currencySymbol || '₹'}</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={itinerary.totalCost}
                      onChange={(e) => handleTotalCostChange(parseFloat(e.target.value) || 0)}
                      className="w-full pl-9 pr-3 py-2 text-base font-bold bg-white border border-slate-200 rounded-lg text-slate-900"
                    />
                  </div>
                </div>

                {/* Advance Paid */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Advance Amount Paid ({itinerary.currency || 'INR'})
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 font-bold text-emerald-600">{itinerary.currencySymbol || '₹'}</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={itinerary.advancePaid}
                      onChange={(e) => handleAdvancePaidChange(parseFloat(e.target.value) || 0)}
                      className="w-full pl-9 pr-3 py-2 text-base font-bold bg-white border border-slate-200 rounded-lg text-emerald-700"
                    />
                  </div>
                </div>

                {/* Pending Balance */}
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-300">
                  <span className="block text-xs font-semibold text-amber-900 mb-1">
                    Pending Balance Due
                  </span>
                  <div className="text-xl font-black text-amber-950">
                    {itinerary.currencySymbol || '₹'}{itinerary.pendingAmount.toLocaleString('en-IN')}
                  </div>
                  <span className="text-[10px] text-amber-800 font-semibold block mt-1">
                    Ledger Status: {itinerary.paymentStatus}
                  </span>
                </div>

              </div>

            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-6 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setActiveStep(4)}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition text-center"
            >
              ← Back to Inclusions & Notes
            </button>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onSaveDraft(prepareItineraryForOutput(itinerary))}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition text-center"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => onGeneratePreview(prepareItineraryForOutput(itinerary))}
                className="w-full sm:w-auto px-6 py-2.5 text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 rounded-lg shadow-sm transition active:scale-95 text-center"
              >
                Generate & Preview Proposal →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* QUICK HOTEL MODAL */}
      {/* ========================================================================= */}
      {quickHotelModalDayId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm">Register New Partner Hotel</h3>
              <button onClick={() => setQuickHotelModalDayId(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Hotel Property Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Trident Hotel Jaipur"
                  value={quickHotelData.name}
                  onChange={(e) => setQuickHotelData({ ...quickHotelData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City / Location</label>
                  <input
                    type="text"
                    value={quickHotelData.city}
                    onChange={(e) => setQuickHotelData({ ...quickHotelData, city: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Star Category</label>
                  <select
                    value={quickHotelData.starCategory}
                    onChange={(e) => setQuickHotelData({ ...quickHotelData, starCategory: parseInt(e.target.value) || 4 })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {[3, 4, 5].map((s) => (
                      <option key={s} value={s}>{s} Stars</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Room Category</label>
                <input
                  type="text"
                  value={quickHotelData.roomCategory}
                  onChange={(e) => setQuickHotelData({ ...quickHotelData, roomCategory: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuickHotelModalDayId(null)}
                className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!quickHotelData.name.trim()) return;
                  const newHotel = onAddNewHotelQuick(quickHotelData);
                  const dayIdx = itinerary.days.findIndex(d => d.id === quickHotelModalDayId);
                  if (dayIdx >= 0) {
                    handleUpdateDayField(dayIdx, 'hotel', {
                      hotelId: newHotel.id,
                      name: newHotel.name,
                      city: newHotel.city,
                      roomCategory: newHotel.roomCategories[0] || quickHotelData.roomCategory,
                      mealPlan: newHotel.mealPlans[0] || quickHotelData.mealPlan,
                      starCategory: newHotel.starCategory
                    });
                  }
                  setQuickHotelModalDayId(null);
                }}
                className="px-4 py-2 bg-[#151521] hover:bg-[#26214F] text-white font-bold rounded-lg"
              >
                Save & Assign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT ATTRACTION MODAL */}
      {/* ========================================================================= */}
      {isEditAttractionOpen && editingAttraction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Edit Attraction Info & Image</h3>
                <p className="text-[11px] text-slate-500">Update monument name, verified image, duration, or description.</p>
              </div>
              <button onClick={() => setIsEditAttractionOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Image Preview & Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700">Attraction Image</label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3 h-3 text-amber-700" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          alert('Image is too large. Please select an image under 10MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const base64 = ev.target?.result as string;
                          if (base64) {
                            setEditingAttraction({ ...editingAttraction, image: base64 });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editingAttraction.image || ''}
                    onChange={(e) => setEditingAttraction({ ...editingAttraction, image: e.target.value })}
                    placeholder="Paste image URL (https://...) or upload above"
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                  />
                  {editingAttraction.image && (
                    <button
                      type="button"
                      onClick={() => setEditingAttraction({ ...editingAttraction, image: '' })}
                      className="px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg font-medium"
                      title="Clear image"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {editingAttraction.image && (
                  <div className="mt-2 h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative group">
                    <SafeImage src={editingAttraction.image} alt={editingAttraction.name} className="w-full h-full object-cover" />
                    <div className="absolute bottom-1.5 right-1.5 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-xs">
                      Live Preview
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Attraction Name *</label>
                <input
                  type="text"
                  value={editingAttraction.name}
                  onChange={(e) => setEditingAttraction({ ...editingAttraction, name: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={editingAttraction.category}
                    onChange={(e) => setEditingAttraction({ ...editingAttraction, category: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Recommended Duration</label>
                  <input
                    type="text"
                    value={editingAttraction.duration}
                    onChange={(e) => setEditingAttraction({ ...editingAttraction, duration: e.target.value })}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={editingAttraction.shortDescription}
                  onChange={(e) => setEditingAttraction({ ...editingAttraction, shortDescription: e.target.value })}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!editingAttraction.unesco}
                  onChange={(e) => setEditingAttraction({ ...editingAttraction, unesco: e.target.checked })}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="font-semibold text-slate-800">UNESCO World Heritage Site</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEditAttractionOpen(false)}
                className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditedAttraction}
                className="px-4 py-2 bg-[#151521] hover:bg-[#26214F] text-amber-300 font-bold rounded-lg shadow-sm"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Pre-Loaded Photo Library Modal */}
      {isCoverPhotoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-amber-600" />
                  Pre-Loaded Destinations & Monuments Library ({allCatalogPhotos.length}+ Photos)
                </h3>
                <p className="text-xs text-slate-500">
                  Click on any photo to immediately select it as the Page 1 Main Cover Photo for your client proposal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCoverPhotoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Search Controls */}
            <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={coverPhotoSearchQuery}
                  onChange={(e) => setCoverPhotoSearchQuery(e.target.value)}
                  placeholder="Search monuments or destinations (e.g. Taj Mahal, Qutub, Jaipur, Fort, Beach, Lake, Delhi)..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
                />
                {coverPhotoSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setCoverPhotoSearchQuery('')}
                    className="absolute right-3 top-2 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <select
                value={coverPhotoDestFilter}
                onChange={(e) => setCoverPhotoDestFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-amber-500"
              >
                <option value="ALL">All Destinations ({allCatalogPhotos.length})</option>
                {uniqueDestNames.map(dName => (
                  <option key={dName} value={dName}>{dName}</option>
                ))}
              </select>

              <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCoverPhotoTypeFilter('ALL')}
                  className={`px-3 py-1.5 rounded-md transition ${
                    coverPhotoTypeFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setCoverPhotoTypeFilter('monument')}
                  className={`px-3 py-1.5 rounded-md transition ${
                    coverPhotoTypeFilter === 'monument'
                      ? 'bg-white text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Monuments
                </button>
                <button
                  type="button"
                  onClick={() => setCoverPhotoTypeFilter('destination')}
                  className={`px-3 py-1.5 rounded-md transition ${
                    coverPhotoTypeFilter === 'destination'
                      ? 'bg-white text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Destinations
                </button>
              </div>
            </div>

            {/* Modal Photo Grid */}
            <div className="p-4 overflow-y-auto flex-1">
              {filteredCatalogPhotos.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ImageIcon className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No photos match your filter</p>
                  <p className="text-xs text-slate-400 mt-1">Try clearing your search query or selecting a different destination.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                  {filteredCatalogPhotos.map(item => {
                    const isSelected = itinerary.coverImage === item.image;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setItinerary(prev => ({ ...prev, coverImage: item.image }));
                          setIsCoverPhotoModalOpen(false);
                        }}
                        className={`group relative text-left rounded-xl overflow-hidden border transition bg-white shadow-2xs flex flex-col ${
                          isSelected
                            ? 'border-amber-500 ring-2 ring-amber-400 bg-amber-50/50'
                            : 'border-slate-200 hover:border-amber-400 hover:shadow-md'
                        }`}
                      >
                        <div className="relative aspect-video w-full bg-slate-100 overflow-hidden">
                          <SafeImage src={item.image} alt={item.name} loading="lazy" className="w-full h-full object-cover transition duration-300 group-hover:scale-105" />
                          {item.unesco && (
                            <span className="absolute top-1.5 left-1.5 bg-amber-500 text-slate-950 font-black text-[8px] px-1.5 py-0.5 rounded shadow-2xs leading-none">
                              UNESCO
                            </span>
                          )}
                          <span className="absolute top-1.5 right-1.5 bg-slate-900/75 backdrop-blur-2xs text-white text-[8px] font-semibold px-1.5 py-0.5 rounded leading-none">
                            {item.type === 'monument' ? 'Monument' : 'Destination'}
                          </span>
                          {isSelected && (
                            <div className="absolute inset-0 bg-amber-500/25 flex items-center justify-center">
                              <span className="bg-amber-500 text-slate-950 text-xs font-black px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                                <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" /> Active Cover
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col justify-between">
                          <span className="text-xs font-bold text-slate-800 line-clamp-1 group-hover:text-amber-700" title={item.name}>
                            {item.name}
                          </span>
                          <span className="text-[10px] text-slate-500 truncate mt-0.5" title={item.subtitle}>
                            {item.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
              <span>Showing {filteredCatalogPhotos.length} of {allCatalogPhotos.length} photos</span>
              <button
                type="button"
                onClick={() => setIsCoverPhotoModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-lg transition"
              >
                Close Library
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD / EDIT DESTINATION MODAL */}
      {/* ========================================================================= */}
      {destModalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {destModalState.mode === 'edit' ? 'Edit Destination Details' : 'Add Custom Destination'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {destModalState.mode === 'edit' ? 'Update destination details in database.' : 'Create a custom destination to use across itineraries.'}
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setDestModalState(prev => ({ ...prev, isOpen: false }))} 
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Destination Name *</label>
                <input
                  type="text"
                  value={destModalState.name}
                  onChange={(e) => setDestModalState(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Ranthambore, Pushkar, Varanasi..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">State / Region</label>
                <input
                  type="text"
                  value={destModalState.state}
                  onChange={(e) => setDestModalState(prev => ({ ...prev, state: e.target.value }))}
                  placeholder="e.g. Rajasthan, Uttar Pradesh, Delhi..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Highlights / Short Description</label>
                <textarea
                  rows={2}
                  value={destModalState.shortDescription}
                  onChange={(e) => setDestModalState(prev => ({ ...prev, shortDescription: e.target.value }))}
                  placeholder="Scenic wildlife reserve known for Bengal tigers and royal fort..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700">Hero Cover Image</label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3 h-3 text-amber-700" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          alert('Image is too large. Please select an image under 10MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const base64 = ev.target?.result as string;
                          if (base64) {
                            setDestModalState(prev => ({ ...prev, heroImage: base64 }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={destModalState.heroImage}
                    onChange={(e) => setDestModalState(prev => ({ ...prev, heroImage: e.target.value }))}
                    placeholder="Paste image URL (https://...) or upload above"
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                  />
                  {destModalState.heroImage && (
                    <button
                      type="button"
                      onClick={() => setDestModalState(prev => ({ ...prev, heroImage: '' }))}
                      className="px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg font-medium"
                      title="Clear image"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {destModalState.heroImage && (
                  <div className="mt-2 h-32 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative group">
                    <SafeImage src={destModalState.heroImage} alt={destModalState.name} className="w-full h-full object-cover" />
                    <div className="absolute bottom-1.5 right-1.5 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-xs">
                      Live Preview
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDestModalState(prev => ({ ...prev, isOpen: false }))}
                className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDestinationModal}
                disabled={!destModalState.name.trim()}
                className="px-4 py-2 bg-[#151521] hover:bg-[#26214F] text-amber-300 font-bold rounded-lg shadow-sm disabled:opacity-50"
              >
                {destModalState.mode === 'edit' ? 'Save Changes' : 'Save Destination'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD CUSTOM ATTRACTION MODAL */}
      {/* ========================================================================= */}
      {addAttractionModalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Add Custom Attraction</h3>
                <p className="text-[11px] text-slate-500">
                  Add a monument, activity, or sightseeing spot to <strong className="text-amber-700">{addAttractionModalState.destinationName}</strong>.
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setAddAttractionModalState(prev => ({ ...prev, isOpen: false }))} 
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Attraction / Monument Name *</label>
                <input
                  type="text"
                  value={addAttractionModalState.name}
                  onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Jhalana Leopard Safari, Chokhi Dhani, City Walk..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700">Attraction Image</label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shadow-2xs">
                    <Upload className="w-3 h-3 text-amber-700" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          alert('Image is too large. Please select an image under 10MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const base64 = ev.target?.result as string;
                          if (base64) {
                            setAddAttractionModalState(prev => ({ ...prev, image: base64 }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={addAttractionModalState.image}
                    onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, image: e.target.value }))}
                    placeholder="Paste image URL (https://...) or upload above"
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                  />
                  {addAttractionModalState.image && (
                    <button
                      type="button"
                      onClick={() => setAddAttractionModalState(prev => ({ ...prev, image: '' }))}
                      className="px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg font-medium"
                      title="Clear image"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {addAttractionModalState.image && (
                  <div className="mt-2 h-32 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative group">
                    <SafeImage src={addAttractionModalState.image} alt={addAttractionModalState.name || 'Attraction Preview'} className="w-full h-full object-cover" />
                    <div className="absolute bottom-1.5 right-1.5 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-xs">
                      Live Preview
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={addAttractionModalState.category}
                    onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, category: e.target.value }))}
                    placeholder="e.g. Wildlife & Safari, Monument, Temple..."
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Recommended Duration</label>
                  <input
                    type="text"
                    value={addAttractionModalState.duration}
                    onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, duration: e.target.value }))}
                    placeholder="e.g. 2 Hours, Half Day..."
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Description</label>
                <textarea
                  rows={2}
                  value={addAttractionModalState.shortDescription}
                  onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, shortDescription: e.target.value }))}
                  placeholder="Highlights and notable experiences..."
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addAttractionModalState.unesco}
                  onChange={(e) => setAddAttractionModalState(prev => ({ ...prev, unesco: e.target.checked }))}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="font-semibold text-slate-800">UNESCO World Heritage Site</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAddAttractionModalState(prev => ({ ...prev, isOpen: false }))}
                className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveNewCustomAttraction}
                disabled={!addAttractionModalState.name.trim()}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg shadow-sm disabled:opacity-50"
              >
                Add to Day & Catalogue
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default React.memo(ItineraryBuilder);
