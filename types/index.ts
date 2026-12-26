export type BookingStatus = 'Draft' | 'Generated' | 'Sent' | 'Confirmed' | 'Cancelled' | 'Completed';
export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Refunded' | 'Cancelled';
export type CostDisplayType = 'total_only' | 'breakdown' | 'itemized_split';

export interface ChildInfo {
  id: string;
  age: number;
}

export interface DayMealPlan {
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  note?: string;
}

export interface DayHotelSelection {
  hotelId?: string;
  name: string;
  city?: string;
  roomCategory: string;
  mealPlan: string;
  starCategory?: number;
  address?: string;
  price?: number;
}

export interface DayTransfer {
  from: string;
  to: string;
  distanceKm?: number;
  driveTime?: string;
  description?: string;
}

export interface DayArrivalDetails {
  enabled: boolean;
  transitType?: 'flight' | 'train' | 'bus';
  point: 'Airport' | 'Railway Station' | 'Bus Terminal' | 'Hotel Pickup' | 'City Center' | 'Other';
  flightOrTrainNumber?: string;
  arrivalTime?: string;
  pickupLocation?: string;
  includeHotelCheckIn?: boolean;
  checkInTiming?: 'before_sightseeing' | 'after_sightseeing';
  notes?: string;
}

export interface DayDepartureDetails {
  enabled: boolean;
  transitType?: 'flight' | 'train' | 'bus';
  point: 'Airport' | 'Railway Station' | 'Bus Terminal' | 'Hotel Drop' | 'City Center' | 'Other';
  flightOrTrainNumber?: string;
  departureTime?: string;
  dropLocation?: string;
  notes?: string;
}

export type InterCityTransitType = 'car' | 'flight' | 'train' | 'bus' | 'cruise' | 'ferry' | 'toy_train' | 'seaplane';

export interface InterCityFlightDetails {
  flightNumber: string;
  airline?: string;
  departureAirport?: string;
  departureCity?: string;
  departureTime?: string;
  arrivalAirport?: string;
  arrivalCity?: string;
  arrivalTime?: string;
  pnr?: string;
}

export interface InterCityTrainDetails {
  trainNumber: string;
  trainName?: string;
  departureStation?: string;
  departureTime?: string;
  arrivalStation?: string;
  arrivalTime?: string;
  pnr?: string;
  coachClass?: string;
}

export interface InterCityBusDetails {
  busNumber?: string;
  operator?: string;
  departureStation?: string;
  departureTime?: string;
  arrivalStation?: string;
  arrivalTime?: string;
  pnr?: string;
  seatType?: string;
}

export interface InterCityCruiseDetails {
  cruiseLine?: string;
  vesselName?: string;
  departurePort?: string;
  departureTime?: string;
  arrivalPort?: string;
  arrivalTime?: string;
  cabinCategory?: string;
  bookingRef?: string;
}

export interface InterCityFerryDetails {
  operator?: string;
  vesselName?: string;
  departurePort?: string;
  departureTime?: string;
  arrivalPort?: string;
  arrivalTime?: string;
  ticketClass?: string;
  bookingRef?: string;
}

export interface InterCityToyTrainDetails {
  trainNumber?: string;
  trainName?: string;
  departureStation?: string;
  departureTime?: string;
  arrivalStation?: string;
  arrivalTime?: string;
  coachClass?: string;
  pnr?: string;
}

export interface InterCitySeaplaneDetails {
  operator?: string;
  flightNumber?: string;
  departurePoint?: string;
  departureTime?: string;
  arrivalPoint?: string;
  arrivalTime?: string;
  bookingRef?: string;
}

export interface CitySightseeing {
  id: string;
  destination: string;
  destinationDescription?: string;
  attractionIds: string[];
  attractionNames: string[];
  attractionDescriptions?: Record<string, string>;
  checkIn?: boolean;
  checkOut?: boolean;
  skipSightseeing?: boolean; // Proceed to next destination without sightseeing in this city
  transitType?: InterCityTransitType; // 'car' | 'flight' | 'train' | 'bus' | 'cruise' | 'ferry' | 'toy_train' | 'seaplane' (defaults to 'car')
  driveToNext?: {
    toCity: string;
    distanceKm?: number;
    driveTime?: string;
    routeVia?: string;
  };
  flightToNext?: InterCityFlightDetails;
  trainToNext?: InterCityTrainDetails;
  busToNext?: InterCityBusDetails;
  cruiseToNext?: InterCityCruiseDetails;
  ferryToNext?: InterCityFerryDetails;
  toyTrainToNext?: InterCityToyTrainDetails;
  seaplaneToNext?: InterCitySeaplaneDetails;
}

export type HotelStarTier = '3_star' | '4_star' | '5_star';

export type HotelConfigMode = 'multi_tier' | 'category_wise';

export interface EnabledHotelTiers {
  star3: boolean;
  star4: boolean;
  star5: boolean;
}

export interface DayHotelTiers {
  threeStar?: DayHotelSelection;
  fourStar?: DayHotelSelection;
  fiveStar?: DayHotelSelection;
}

export interface CategoryWiseHotelOptions {
  threeStar?: DayHotelSelection[];
  fourStar?: DayHotelSelection[];
  fiveStar?: DayHotelSelection[];
}

export interface TierPricingData {
  totalCost: number;
  transportCost?: number;
  accommodationCost?: number;
  flightCost?: number;
  optionPrices?: Record<string, number>;
  optionLabels?: string[];
  activeOptionIndex?: number;
  activeOptionKey?: string;
}

export interface LumpSumPricingComponents {
  hotel: boolean;
  car: boolean;
  flight: boolean;
}

export interface PricingTiers {
  threeStar?: TierPricingData;
  fourStar?: TierPricingData;
  fiveStar?: TierPricingData;
}

export interface ItineraryDay {
  id: string;
  dayNumber: number;
  date?: string;
  title: string;
  destination: string;
  destinationDescription?: string;
  attractionIds: string[];
  attractionNames: string[];
  attractionDescriptions?: Record<string, string>;
  description: string;
  isOvernightSameLocation: boolean;
  overnightLocation: string;
  transfer?: DayTransfer;
  meals: DayMealPlan;
  hotel?: DayHotelSelection;
  hotelTiers?: DayHotelTiers;
  categoryWiseHotels?: CategoryWiseHotelOptions;
  excludeHotel?: boolean; // When true, completely exclude/hide hotel for this day
  images: string[];
  notes?: string;
  // Day 1 / Arrival Details
  arrivalDetails?: DayArrivalDetails;
  // Final Day / Departure Details
  departureDetails?: DayDepartureDetails;
  // Multi-city sightseeing in a single day
  isMultiCity?: boolean;
  cities?: CitySightseeing[];
  // Shopping & Leisure options
  shoppingEnabled?: boolean;
  shoppingIfTimePermits?: boolean;
  shoppingTimeOfDay?: 'morning' | 'afternoon' | 'evening';
  shoppingTimePermits?: boolean;
  leisureEnabled?: boolean;
  leisureSlot?: 'Morning' | 'Afternoon' | 'Evening';
}

export interface ConnectingFlightLeg {
  id: string;
  layoverCity: string; // e.g. "Delhi (DEL T3)"
  layoverDuration?: string; // e.g. "2h 15m"
  previousArrivalDate?: string; // Preceding leg's arrival date at layover airport
  previousArrivalTime?: string; // Preceding leg's arrival time at layover airport
  airline?: string; // Connecting flight airline, e.g. "IndiGo"
  flightNumber?: string; // Connecting flight number, e.g. "6E-512"
  pnr?: string; // Optional separate PNR for connecting leg
  departureDate?: string; // Onward departure date from layover airport
  departureTime?: string; // Onward departure time from layover airport
}

export interface BookedFlightInfo {
  id: string;
  type: 'arrival' | 'departure' | 'intercity';
  sectorTitle: string; // e.g. "Inbound / Arrival Flight (Mumbai → Delhi)"
  transitType?: 'flight' | 'train' | 'bus';
  airline: string; // e.g. "IndiGo", "Vande Bharat Express", "Zingbus"
  flightNumber: string; // e.g. "6E-204", "20171", "DL-01-A-1234"
  departureCity: string; // e.g. "Mumbai (BOM)"
  departureDate?: string;
  departureTime: string; // e.g. "07:15 AM"
  arrivalCity: string; // e.g. "Delhi (DEL T3)"
  arrivalDate?: string;
  arrivalTime: string; // e.g. "09:30 AM"
  pnr?: string; // e.g. "6E-ABC123"
  cabinClass?: string; // e.g. "Economy", "2AC", "AC Sleeper"
  baggage?: string; // e.g. "15 Kg Check-in + 7 Kg Cabin"
  notes?: string;
  isConnecting?: boolean;
  connectingLegs?: ConnectingFlightLeg[];
}

export interface TourFlightsBooking {
  flightsBookedByUs: boolean; // "Flight arrival and departure details if we book the flights"
  railwayBookedByUs?: boolean; // "Railway booked by us"
  busBookedByUs?: boolean; // "Bus booked by us"
  outboundBookedByUs?: boolean; // "Outbound booked by us"
  flights: BookedFlightInfo[];
}

export interface CostBreakdown {
  vehicle?: number;
  accommodation?: number;
  sightseeing?: number;
  guide?: number;
  transfers?: number;
  taxes?: number;
  other?: number;
}

export interface CalendarEventRef {
  calendarAccountId: string;
  eventId: string;
}

export interface Itinerary {
  id: string;
  referenceNumber: string;
  voucherReference?: string;
  tourName: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  datesNotConfirmed: boolean;
  startDate?: string;
  endDate?: string;
  durationText: string;
  nights: number;
  daysCount: number;
  adults: number;
  children: number;
  childrenDetails: ChildInfo[];
  totalPax: number;
  paxSummary: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleCategory: string;
  customVehicle?: string;
  customVehicleBrand?: string;
  customVehicleModel?: string;
  customVehicleCapacity?: string;
  vehicleDisplay: string;
  days: ItineraryDay[];
  includeHotels?: boolean;
  hotelTiersEnabled?: boolean;
  hotelConfigMode?: HotelConfigMode;
  enabledHotelTiers?: EnabledHotelTiers;
  selectedHotelTier?: HotelStarTier;
  pricingTiers?: PricingTiers;
  itemizedPriceSplit?: boolean;
  transportRate?: number;
  accommodationRate?: number;
  flightRate?: number;
  lumpSumComponents?: LumpSumPricingComponents;
  showCostInItinerary: boolean;
  costDisplayType: CostDisplayType;
  currency: string;
  currencySymbol: string;
  totalCost: number;
  costBreakdown: CostBreakdown;
  advancePaid: number;
  pendingAmount: number;
  paymentStatus: PaymentStatus;
  inclusions: string[];
  exclusions: string[];
  specialNotes: string;
  coverImage?: string;
  flightBookings?: TourFlightsBooking;
  status: BookingStatus;
  confirmedAt?: string;
  googleCalendarEventId?: string;
  calendarEventIds?: CalendarEventRef[];
  createdAt: string;
  updatedAt: string;
  brandId?: string;
  sequenceNumber?: number;
  version?: number;
  isProtected?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Destination {
  id: string;
  name: string;
  state: string;
  country?: string; // e.g. "India", "Vietnam", "Sri Lanka", "United Arab Emirates", etc.
  shortDescription: string;
  detailedDescription: string;
  recommendedDuration: string;
  heroImage: string;
  gallery: string[];
  brandId?: string;
  source?: 'lobo_preloaded' | 'custom';
  originalDestinationId?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Attraction {
  id: string;
  destinationId: string;
  destinationName: string;
  name: string;
  shortDescription: string;
  detailedDescription: string;
  duration: string;
  category: string;
  unesco: boolean;
  image: string;
  notes?: string;
  state?: string;
  country?: string;
  brandId?: string;
  source?: 'lobo_preloaded' | 'custom';
  originalAttractionId?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Hotel {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  starCategory: number;
  rating: number;
  reviewCount: number;
  phone: string;
  email: string;
  website: string;
  description: string;
  roomCategories: string[];
  mealPlans: string[];
  checkInTime: string;
  checkOutTime: string;
  image: string;
  gallery?: string[];
  partnershipStatus: 'Contracted' | 'Preferred' | 'Regular';
  contractedRate?: string;
  contactPerson?: string;
  googlePlaceId?: string;
  brandId?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface VehicleOption {
  brand: string;
  models: string[];
  category: string;
}

// ===================== ADD-ON TYPES =====================

export interface GoogleCalendarAccount {
  id: string;
  label: string;           // e.g. "Ravi — Dispatch"
  googleEmail: string;
  calendarId: string;      // specific Google Calendar ID within the account
  isDefault: boolean;      // default for new bookings
  connectionStatus: 'connected' | 'needs_reconnect';
  accessToken?: string;    // session token or active access token
  refreshToken?: string;   // persistent refresh token from OAuth auth code flow
  tokenExpiresAt?: number; // timestamp ms when accessToken expires
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  licenseNumber?: string;
  defaultVehicleId?: string;
  status: 'active' | 'inactive';
  isActive?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  brandId?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
}

export interface FleetVehicle {
  id: string;
  plateNumber: string;     // unique, required
  registrationNumber?: string; // alias
  brand: string;           // from Vehicle Catalogue
  model: string;           // from Vehicle Catalogue
  modelName?: string;      // alias
  seats?: number;
  capacity?: number;       // alias
  type?: string;
  category?: string;       // alias
  fuelType?: string;
  colour?: string;
  year?: number;
  photo?: string;
  defaultDriverId?: string;
  status: 'active' | 'maintenance' | 'inactive';
  isActive?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  brandId?: string;
  createdBy?: string;
  updatedBy?: string;
  rcExpiry?: string;        // YYYY-MM-DD
  insuranceExpiry?: string; // YYYY-MM-DD
  pucExpiry?: string;       // YYYY-MM-DD
  createdAt: string;
  addedDate: string;        // date vehicle was added — for idle-day calculation
}

export interface BookingReminder {
  id: string;
  type: 'offset' | 'custom';
  offsetDays?: number;     // e.g. 7, 5, 2 — N days before tour start
  customDateTime?: string; // ISO string for exact date/time
  calendarAccountIds: string[];
  status: 'scheduled' | 'sent' | 'failed';
}

export interface BookingDayLocation {
  dayNo: number;
  date?: string;
  place: string;
  overridden: boolean;     // true if manually overridden from itinerary plan
}

export interface OutsourcedVehicleInfo {
  vendorCompanyName: string;
  vendorContactNumber: string;
  bookingConfirmed: boolean;
  vendorContactPerson?: string;
  rate?: number;
  vehicleDescription?: string;
  driverName?: string;
  driverPhone?: string;
}

export type OperationalBookingStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';

export interface OperationalBooking {
  id: string;
  voucherNo: string;           // LTV-XXXX-XXXX
  itineraryRef: string;        // LT-XXXX-XXXX
  itineraryId: string;         // links to Itinerary.id
  tourPackageName: string;
  client: {
    name: string;
    phone?: string;
    email?: string;
  };
  startDate: string;           // YYYY-MM-DD (may be prompted at voucher time)
  endDate: string;             // YYYY-MM-DD
  flightOrArrivalDetails?: string;  // auto from Day 1 arrivalDetails
  tourCost?: number;
  profit?: number;
  profitNote?: string;
  vehicleDisplay?: string;     // e.g. "Kia Carens"
  vehicleSource: 'own' | 'outsourced';
  ownVehicleId?: string;
  ownDriverId?: string;
  outsourced?: OutsourcedVehicleInfo;
  dayLocations: BookingDayLocation[];
  reminders: BookingReminder[];
  calendarEventIds: CalendarEventRef[];
  calendarAccountIds: string[];  // which calendars this booking is synced to
  status: OperationalBookingStatus;
  assignedTo?: string;          // e.g. "Russel Gomes", "russelgomes12@gmail.com"
  assignedUserEmail?: string;   // specific dispatcher/admin email
  notes?: string;               // booking operations notes
  pickupLocation?: string;      // initial pickup point
  dropLocation?: string;        // final drop-off point
  pickupTime?: string;          // e.g. "09:00"
  createdAt: string;
  updatedAt: string;
  brandId?: string;
  isDeleted?: boolean;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface AppSettings {
  companyName: string;
  tagline: string;
  logoUrl: string;
  phones: string[];
  email: string;
  address: string;
  website: string;
  referencePrefix: string;
  nextReferenceSequence: number;
  voucherTerms: string;
  defaultInclusions: string[];
  defaultExclusions: string[];
  brandColorPrimary: string;
  brandColorSecondary: string;
  brandColorAccent: string;
  connectedCalendars?: GoogleCalendarAccount[];
}


// =========================================================================
// MULTI-BRAND & WHITE-LABEL TYPES
// =========================================================================

export interface Brand {
  id: string;
  name: string;
  slug: string;
  code: string;
  logoUrl?: string;
  brandColorPrimary?: string;
  brandColorSecondary?: string;
  brandColorAccent?: string;
  brochureColors?: {
    headerBg?: string;
    headerText?: string;
    accentPill?: string;
  };
  contactInfo?: {
    phones?: string[];
    email?: string;
    address?: string;
    website?: string;
    footerText?: string;
  };
  referencePrefix?: string;
  maxUsers: number;
  userCount?: number;
  itineraryCount?: number;
  status: 'active' | 'suspended' | 'pending';
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// AUTH, ROLES & PERMISSIONS TYPES
// =========================================================================

export type UserRole = 'super_admin' | 'brand_admin' | 'operator' | 'viewer' | 'staff';

export interface UserPermissions {
  canCreateItinerary?: boolean;
  canEditItinerary?: boolean;
  canDeleteItinerary?: boolean;
  canManageFleet?: boolean;
  canManageDrivers?: boolean;
  canManageBookings?: boolean;
  canManageDestinations?: boolean;
  canManageHotels?: boolean;
  canViewReports?: boolean;
  canManageSettings?: boolean;
  canManageUsers?: boolean;
  itineraries_view?: boolean;
  itineraries_create?: boolean;
  itineraries_edit?: boolean;
  itineraries_delete?: boolean;
  itineraries_restore?: boolean;
  status_change?: boolean;
  voucher_issue?: boolean;
  destinations_manage?: boolean;
  hotels_manage?: boolean;
  fleet_manage?: boolean;
  drivers_manage?: boolean;
  reports_export?: boolean;
  reminders_manage?: boolean;
  activity_log_view?: boolean;
  users_manage?: boolean;
  settings_edit?: boolean;
}

export const DEFAULT_PERMISSIONS: UserPermissions = {
  canCreateItinerary: true,
  canEditItinerary: true,
  canDeleteItinerary: false,
  canManageFleet: true,
  canManageDrivers: true,
  canManageBookings: true,
  canManageDestinations: true,
  canManageHotels: true,
  canViewReports: true,
  canManageSettings: false,
  canManageUsers: false,
  itineraries_view: true,
  itineraries_create: true,
  itineraries_edit: true,
  itineraries_delete: false,
  itineraries_restore: false,
  status_change: true,
  voucher_issue: true,
  destinations_manage: true,
  hotels_manage: true,
  fleet_manage: true,
  drivers_manage: true,
  reports_export: true,
  reminders_manage: true,
  activity_log_view: false,
  users_manage: false,
  settings_edit: false
};

export interface User {
  id: string;
  brandId: string;
  brandName?: string;
  email: string;
  passwordHash?: string;
  fullName: string;
  role: UserRole;
  permissions: UserPermissions;
  failedLoginAttempts: number;
  lockedUntil?: string | null;
  mustChangePassword?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SessionInfo {
  token: string;
  user: User;
  brand: Brand;
  viewingAsBrand?: Brand | null;
}

// =========================================================================
// ACTIVITY AUDIT LOG
// =========================================================================

export interface ActivityLog {
  id: string;
  brandId: string;
  userId?: string;
  userEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, any>;
  createdAt: string;
}
