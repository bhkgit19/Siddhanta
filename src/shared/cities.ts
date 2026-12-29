export interface CityPreset {
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  ianaZone: string;
}

export const CITY_PRESETS: CityPreset[] = [
  // India — major metros, state capitals & regional hubs
  { name: 'New Delhi', region: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, ianaZone: 'Asia/Kolkata' },
  { name: 'Mumbai', region: 'Maharashtra', country: 'India', latitude: 19.076, longitude: 72.8777, ianaZone: 'Asia/Kolkata' },
  { name: 'Hyderabad', region: 'Telangana', country: 'India', latitude: 17.385, longitude: 78.4867, ianaZone: 'Asia/Kolkata' },
  { name: 'Bengaluru', region: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946, ianaZone: 'Asia/Kolkata' },
  { name: 'Chennai', region: 'Tamil Nadu', country: 'India', latitude: 13.0827, longitude: 80.2707, ianaZone: 'Asia/Kolkata' },
  { name: 'Kolkata', region: 'West Bengal', country: 'India', latitude: 22.5726, longitude: 88.3639, ianaZone: 'Asia/Kolkata' },
  { name: 'Varanasi', region: 'Uttar Pradesh', country: 'India', latitude: 25.3176, longitude: 82.9739, ianaZone: 'Asia/Kolkata' },
  { name: 'Pune', region: 'Maharashtra', country: 'India', latitude: 18.5204, longitude: 73.8567, ianaZone: 'Asia/Kolkata' },
  { name: 'Ahmedabad', region: 'Gujarat', country: 'India', latitude: 23.0225, longitude: 72.5714, ianaZone: 'Asia/Kolkata' },
  { name: 'Jaipur', region: 'Rajasthan', country: 'India', latitude: 26.9124, longitude: 75.7873, ianaZone: 'Asia/Kolkata' },
  { name: 'Lucknow', region: 'Uttar Pradesh', country: 'India', latitude: 26.8467, longitude: 80.9462, ianaZone: 'Asia/Kolkata' },
  { name: 'Chandigarh', region: 'Chandigarh', country: 'India', latitude: 30.7333, longitude: 76.7794, ianaZone: 'Asia/Kolkata' },
  { name: 'Amritsar', region: 'Punjab', country: 'India', latitude: 31.634, longitude: 74.8723, ianaZone: 'Asia/Kolkata' },
  { name: 'Patna', region: 'Bihar', country: 'India', latitude: 25.5941, longitude: 85.1376, ianaZone: 'Asia/Kolkata' },
  { name: 'Bhopal', region: 'Madhya Pradesh', country: 'India', latitude: 23.2599, longitude: 77.4126, ianaZone: 'Asia/Kolkata' },
  { name: 'Indore', region: 'Madhya Pradesh', country: 'India', latitude: 22.7196, longitude: 75.8577, ianaZone: 'Asia/Kolkata' },
  { name: 'Nagpur', region: 'Maharashtra', country: 'India', latitude: 21.1458, longitude: 79.0882, ianaZone: 'Asia/Kolkata' },
  { name: 'Surat', region: 'Gujarat', country: 'India', latitude: 21.1702, longitude: 72.8311, ianaZone: 'Asia/Kolkata' },
  { name: 'Vadodara', region: 'Gujarat', country: 'India', latitude: 22.3072, longitude: 73.1812, ianaZone: 'Asia/Kolkata' },
  { name: 'Bhubaneswar', region: 'Odisha', country: 'India', latitude: 20.2961, longitude: 85.8245, ianaZone: 'Asia/Kolkata' },
  { name: 'Guwahati', region: 'Assam', country: 'India', latitude: 26.1445, longitude: 91.7362, ianaZone: 'Asia/Kolkata' },
  { name: 'Thiruvananthapuram', region: 'Kerala', country: 'India', latitude: 8.5241, longitude: 76.9366, ianaZone: 'Asia/Kolkata' },
  { name: 'Mysuru', region: 'Karnataka', country: 'India', latitude: 12.2958, longitude: 76.6394, ianaZone: 'Asia/Kolkata' },
  { name: 'Mangaluru', region: 'Karnataka', country: 'India', latitude: 12.9141, longitude: 74.856, ianaZone: 'Asia/Kolkata' },
  { name: 'Tirupati', region: 'Andhra Pradesh', country: 'India', latitude: 13.6288, longitude: 79.4192, ianaZone: 'Asia/Kolkata' },
  { name: 'Vijayawada', region: 'Andhra Pradesh', country: 'India', latitude: 16.5062, longitude: 80.648, ianaZone: 'Asia/Kolkata' },
  { name: 'Visakhapatnam', region: 'Andhra Pradesh', country: 'India', latitude: 17.6868, longitude: 83.2185, ianaZone: 'Asia/Kolkata' },
  { name: 'Madurai', region: 'Tamil Nadu', country: 'India', latitude: 9.9252, longitude: 78.1198, ianaZone: 'Asia/Kolkata' },
  { name: 'Coimbatore', region: 'Tamil Nadu', country: 'India', latitude: 11.0168, longitude: 76.9558, ianaZone: 'Asia/Kolkata' },
  { name: 'Kochi', region: 'Kerala', country: 'India', latitude: 9.9312, longitude: 76.2673, ianaZone: 'Asia/Kolkata' },
  { name: 'Ujjain', region: 'Madhya Pradesh', country: 'India', latitude: 23.1765, longitude: 75.7885, ianaZone: 'Asia/Kolkata' },
  { name: 'Dehradun', region: 'Uttarakhand', country: 'India', latitude: 30.3165, longitude: 78.0322, ianaZone: 'Asia/Kolkata' },
  { name: 'Srinagar', region: 'Jammu & Kashmir', country: 'India', latitude: 34.0837, longitude: 74.7973, ianaZone: 'Asia/Kolkata' },
  { name: 'Ranchi', region: 'Jharkhand', country: 'India', latitude: 23.3441, longitude: 85.3096, ianaZone: 'Asia/Kolkata' },
  { name: 'Raipur', region: 'Chhattisgarh', country: 'India', latitude: 21.2514, longitude: 81.6296, ianaZone: 'Asia/Kolkata' },
  // South Asia
  { name: 'Kathmandu', region: 'Bagmati', country: 'Nepal', latitude: 27.7172, longitude: 85.324, ianaZone: 'Asia/Kathmandu' },
  { name: 'Colombo', region: 'Western', country: 'Sri Lanka', latitude: 6.9271, longitude: 79.8612, ianaZone: 'Asia/Colombo' },
  { name: 'Dhaka', region: 'Dhaka', country: 'Bangladesh', latitude: 23.8103, longitude: 90.4125, ianaZone: 'Asia/Dhaka' },
  { name: 'Karachi', region: 'Sindh', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, ianaZone: 'Asia/Karachi' },
  { name: 'Lahore', region: 'Punjab', country: 'Pakistan', latitude: 31.5204, longitude: 74.3587, ianaZone: 'Asia/Karachi' },
  // North America
  { name: 'New York', region: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.006, ianaZone: 'America/New_York' },
  { name: 'San Francisco', region: 'California', country: 'USA', latitude: 37.7749, longitude: -122.4194, ianaZone: 'America/Los_Angeles' },
  { name: 'Los Angeles', region: 'California', country: 'USA', latitude: 34.0522, longitude: -118.2437, ianaZone: 'America/Los_Angeles' },
  { name: 'San Jose', region: 'California', country: 'USA', latitude: 37.3382, longitude: -121.8863, ianaZone: 'America/Los_Angeles' },
  { name: 'Seattle', region: 'Washington', country: 'USA', latitude: 47.6062, longitude: -122.3321, ianaZone: 'America/Los_Angeles' },
  { name: 'Chicago', region: 'Illinois', country: 'USA', latitude: 41.8781, longitude: -87.6298, ianaZone: 'America/Chicago' },
  { name: 'Houston', region: 'Texas', country: 'USA', latitude: 29.7604, longitude: -95.3698, ianaZone: 'America/Chicago' },
  { name: 'Dallas', region: 'Texas', country: 'USA', latitude: 32.7767, longitude: -96.797, ianaZone: 'America/Chicago' },
  { name: 'Austin', region: 'Texas', country: 'USA', latitude: 30.2672, longitude: -97.7431, ianaZone: 'America/Chicago' },
  { name: 'Boston', region: 'Massachusetts', country: 'USA', latitude: 42.3601, longitude: -71.0589, ianaZone: 'America/New_York' },
  { name: 'Washington, D.C.', region: 'District of Columbia', country: 'USA', latitude: 38.9072, longitude: -77.0369, ianaZone: 'America/New_York' },
  { name: 'Atlanta', region: 'Georgia', country: 'USA', latitude: 33.749, longitude: -84.388, ianaZone: 'America/New_York' },
  { name: 'Miami', region: 'Florida', country: 'USA', latitude: 25.7617, longitude: -80.1918, ianaZone: 'America/New_York' },
  { name: 'Denver', region: 'Colorado', country: 'USA', latitude: 39.7392, longitude: -104.9903, ianaZone: 'America/Denver' },
  { name: 'Phoenix', region: 'Arizona', country: 'USA', latitude: 33.4484, longitude: -112.074, ianaZone: 'America/Phoenix' },
  { name: 'Toronto', region: 'Ontario', country: 'Canada', latitude: 43.6532, longitude: -79.3832, ianaZone: 'America/Toronto' },
  { name: 'Vancouver', region: 'British Columbia', country: 'Canada', latitude: 49.2827, longitude: -123.1207, ianaZone: 'America/Vancouver' },
  { name: 'Montreal', region: 'Quebec', country: 'Canada', latitude: 45.5017, longitude: -73.5673, ianaZone: 'America/Toronto' },
  { name: 'Mexico City', region: 'CDMX', country: 'Mexico', latitude: 19.4326, longitude: -99.1332, ianaZone: 'America/Mexico_City' },
  // Europe
  { name: 'London', region: 'England', country: 'UK', latitude: 51.5074, longitude: -0.1278, ianaZone: 'Europe/London' },
  { name: 'Manchester', region: 'England', country: 'UK', latitude: 53.4808, longitude: -2.2426, ianaZone: 'Europe/London' },
  { name: 'Edinburgh', region: 'Scotland', country: 'UK', latitude: 55.9533, longitude: -3.1883, ianaZone: 'Europe/London' },
  { name: 'Dublin', region: 'Leinster', country: 'Ireland', latitude: 53.3498, longitude: -6.2603, ianaZone: 'Europe/Dublin' },
  { name: 'Paris', region: 'Ile-de-France', country: 'France', latitude: 48.8566, longitude: 2.3522, ianaZone: 'Europe/Paris' },
  { name: 'Berlin', region: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405, ianaZone: 'Europe/Berlin' },
  { name: 'Munich', region: 'Bavaria', country: 'Germany', latitude: 48.1351, longitude: 11.582, ianaZone: 'Europe/Berlin' },
  { name: 'Frankfurt', region: 'Hesse', country: 'Germany', latitude: 50.1109, longitude: 8.6821, ianaZone: 'Europe/Berlin' },
  { name: 'Amsterdam', region: 'North Holland', country: 'Netherlands', latitude: 52.3676, longitude: 4.9041, ianaZone: 'Europe/Amsterdam' },
  { name: 'Zurich', region: 'Zurich', country: 'Switzerland', latitude: 47.3769, longitude: 8.5417, ianaZone: 'Europe/Zurich' },
  { name: 'Madrid', region: 'Madrid', country: 'Spain', latitude: 40.4168, longitude: -3.7038, ianaZone: 'Europe/Madrid' },
  { name: 'Rome', region: 'Lazio', country: 'Italy', latitude: 41.9028, longitude: 12.4964, ianaZone: 'Europe/Rome' },
  { name: 'Stockholm', region: 'Stockholm', country: 'Sweden', latitude: 59.3293, longitude: 18.0686, ianaZone: 'Europe/Stockholm' },
  { name: 'Warsaw', region: 'Masovia', country: 'Poland', latitude: 52.2297, longitude: 21.0122, ianaZone: 'Europe/Warsaw' },
  { name: 'Athens', region: 'Attica', country: 'Greece', latitude: 37.9838, longitude: 23.7275, ianaZone: 'Europe/Athens' },
  // Middle East & Africa
  { name: 'Dubai', region: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, ianaZone: 'Asia/Dubai' },
  { name: 'Abu Dhabi', region: 'Abu Dhabi', country: 'UAE', latitude: 24.4539, longitude: 54.3773, ianaZone: 'Asia/Dubai' },
  { name: 'Doha', region: 'Ad Dawhah', country: 'Qatar', latitude: 25.2854, longitude: 51.531, ianaZone: 'Asia/Qatar' },
  { name: 'Riyadh', region: 'Riyadh', country: 'Saudi Arabia', latitude: 24.7136, longitude: 46.6753, ianaZone: 'Asia/Riyadh' },
  { name: 'Cairo', region: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, ianaZone: 'Africa/Cairo' },
  { name: 'Nairobi', region: 'Nairobi', country: 'Kenya', latitude: -1.2921, longitude: 36.8219, ianaZone: 'Africa/Nairobi' },
  { name: 'Johannesburg', region: 'Gauteng', country: 'South Africa', latitude: -26.2041, longitude: 28.0473, ianaZone: 'Africa/Johannesburg' },
  { name: 'Lagos', region: 'Lagos', country: 'Nigeria', latitude: 6.5244, longitude: 3.3792, ianaZone: 'Africa/Lagos' },
  // Asia-Pacific & South America
  { name: 'Singapore', region: 'Central', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, ianaZone: 'Asia/Singapore' },
  { name: 'Kuala Lumpur', region: 'Wilayah Persekutuan', country: 'Malaysia', latitude: 3.139, longitude: 101.6869, ianaZone: 'Asia/Kuala_Lumpur' },
  { name: 'Bangkok', region: 'Bangkok', country: 'Thailand', latitude: 13.7563, longitude: 100.5018, ianaZone: 'Asia/Bangkok' },
  { name: 'Jakarta', region: 'Jakarta', country: 'Indonesia', latitude: -6.2088, longitude: 106.8456, ianaZone: 'Asia/Jakarta' },
  { name: 'Hong Kong', region: 'Hong Kong', country: 'China', latitude: 22.3193, longitude: 114.1694, ianaZone: 'Asia/Hong_Kong' },
  { name: 'Shanghai', region: 'Shanghai', country: 'China', latitude: 31.2304, longitude: 121.4737, ianaZone: 'Asia/Shanghai' },
  { name: 'Tokyo', region: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, ianaZone: 'Asia/Tokyo' },
  { name: 'Seoul', region: 'Seoul', country: 'South Korea', latitude: 37.5665, longitude: 126.978, ianaZone: 'Asia/Seoul' },
  { name: 'Sydney', region: 'NSW', country: 'Australia', latitude: -33.8688, longitude: 151.2093, ianaZone: 'Australia/Sydney' },
  { name: 'Melbourne', region: 'Victoria', country: 'Australia', latitude: -37.8136, longitude: 144.9631, ianaZone: 'Australia/Melbourne' },
  { name: 'Auckland', region: 'Auckland', country: 'New Zealand', latitude: -36.8485, longitude: 174.7633, ianaZone: 'Pacific/Auckland' },
  { name: 'São Paulo', region: 'São Paulo', country: 'Brazil', latitude: -23.5505, longitude: -46.6333, ianaZone: 'America/Sao_Paulo' },
  { name: 'Buenos Aires', region: 'Buenos Aires', country: 'Argentina', latitude: -34.6037, longitude: -58.3816, ianaZone: 'America/Argentina/Buenos_Aires' },
];

const FALLBACK_IANA_ZONES: string[] = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Asia/Colombo',
  'Asia/Dhaka',
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Qatar',
  'Asia/Riyadh',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Bangkok',
  'Asia/Jakarta',
  'Asia/Hong_Kong',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
  'Europe/London',
  'Europe/Dublin',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Zurich',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Stockholm',
  'Europe/Warsaw',
  'Europe/Athens',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Vancouver',
  'America/Mexico_City',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'Africa/Cairo',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Africa/Lagos',
];

/**
 * Returns all IANA timezone identifiers supported by the browser runtime
 * (400+ global zones), falling back to a curated worldwide list if unavailable.
 */
export function getAllIanaTimeZones(): string[] {
  try {
    const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    if (typeof intlAny.supportedValuesOf === 'function') {
      const list = intlAny.supportedValuesOf('timeZone');
      if (Array.isArray(list) && list.length > 0) {
        return list.includes('UTC') ? list : ['UTC', ...list];
      }
    }
  } catch {
    // Ignore runtime gaps and use curated list
  }
  return FALLBACK_IANA_ZONES;
}
