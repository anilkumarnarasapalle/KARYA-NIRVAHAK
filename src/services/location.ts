import { UserLocation } from '@/types';

export const STATE_COORDS: Record<string, { lat: number; lng: number }> = {
  'Andhra Pradesh': { lat: 15.9129, lng: 79.74 },
  'Arunachal Pradesh': { lat: 28.218, lng: 94.7278 },
  Assam: { lat: 26.2006, lng: 92.9376 },
  Bihar: { lat: 25.0961, lng: 85.3131 },
  Chhattisgarh: { lat: 21.2787, lng: 81.8661 },
  Goa: { lat: 15.2993, lng: 74.124 },
  Gujarat: { lat: 22.2587, lng: 71.1924 },
  Haryana: { lat: 29.0588, lng: 76.0856 },
  'Himachal Pradesh': { lat: 31.1048, lng: 77.1734 },
  Jharkhand: { lat: 23.6102, lng: 85.2799 },
  Karnataka: { lat: 15.3173, lng: 75.7139 },
  Kerala: { lat: 10.8505, lng: 76.2711 },
  'Madhya Pradesh': { lat: 22.9734, lng: 78.6569 },
  Maharashtra: { lat: 19.7515, lng: 75.7139 },
  Manipur: { lat: 24.6637, lng: 93.9063 },
  Meghalaya: { lat: 25.467, lng: 91.3662 },
  Mizoram: { lat: 23.1645, lng: 92.9376 },
  Nagaland: { lat: 26.1584, lng: 94.5624 },
  Odisha: { lat: 20.9517, lng: 85.0985 },
  Punjab: { lat: 31.1471, lng: 75.3412 },
  Rajasthan: { lat: 27.0238, lng: 74.2179 },
  Sikkim: { lat: 27.533, lng: 88.5122 },
  'Tamil Nadu': { lat: 11.1271, lng: 78.6569 },
  Telangana: { lat: 18.1124, lng: 79.0193 },
  Tripura: { lat: 23.9408, lng: 91.9882 },
  'Uttar Pradesh': { lat: 26.8467, lng: 80.9462 },
  Uttarakhand: { lat: 30.0668, lng: 79.0193 },
  'West Bengal': { lat: 22.9868, lng: 87.855 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  'Jammu and Kashmir': { lat: 33.7782, lng: 76.5762 },
  Ladakh: { lat: 34.1526, lng: 77.5771 },
  Chandigarh: { lat: 30.7333, lng: 76.7794 },
  Puducherry: { lat: 11.9416, lng: 79.8083 },
  'Andaman and Nicobar Islands': { lat: 11.7401, lng: 92.6586 },
  'Dadra and Nagar Haveli and Daman and Diu': { lat: 20.1809, lng: 73.0169 },
  Lakshadweep: { lat: 10.5667, lng: 72.6417 },
};

const PIN_PREFIX_STATES: Array<{ min: number; max: number; state: string; region: string }> = [
  { min: 11, max: 11, state: 'Delhi', region: 'New Delhi' },
  { min: 12, max: 13, state: 'Haryana', region: 'Haryana' },
  { min: 14, max: 16, state: 'Punjab', region: 'Punjab & Chandigarh' },
  { min: 17, max: 17, state: 'Himachal Pradesh', region: 'Himachal Pradesh' },
  { min: 18, max: 19, state: 'Jammu and Kashmir', region: 'J&K / Ladakh' },
  { min: 20, max: 28, state: 'Uttar Pradesh', region: 'Uttar Pradesh / Uttarakhand' },
  { min: 30, max: 34, state: 'Rajasthan', region: 'Rajasthan' },
  { min: 36, max: 39, state: 'Gujarat', region: 'Gujarat / Daman & Diu' },
  { min: 40, max: 44, state: 'Maharashtra', region: 'Maharashtra / Goa' },
  { min: 45, max: 48, state: 'Madhya Pradesh', region: 'Madhya Pradesh' },
  { min: 49, max: 49, state: 'Chhattisgarh', region: 'Chhattisgarh' },
  { min: 50, max: 50, state: 'Telangana', region: 'Telangana' },
  { min: 51, max: 53, state: 'Andhra Pradesh', region: 'Andhra Pradesh' },
  { min: 56, max: 59, state: 'Karnataka', region: 'Karnataka' },
  { min: 60, max: 64, state: 'Tamil Nadu', region: 'Tamil Nadu / Puducherry' },
  { min: 67, max: 69, state: 'Kerala', region: 'Kerala / Lakshadweep' },
  { min: 70, max: 74, state: 'West Bengal', region: 'West Bengal / Sikkim / A&N' },
  { min: 75, max: 77, state: 'Odisha', region: 'Odisha' },
  { min: 78, max: 78, state: 'Assam', region: 'Assam' },
  { min: 79, max: 79, state: 'Meghalaya', region: 'North East India' },
  { min: 80, max: 85, state: 'Bihar', region: 'Bihar / Jharkhand' },
];

export const PRESET_LOCATIONS: UserLocation[] = [
  // Tirupati, Rayalaseema & Andhra Pradesh Mandals / Villages / Cities
  { city: 'Tirupati', area: 'Korlagunta & Town Club', mandal: 'Tirupati Urban', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517501', lat: 13.6288, lng: 79.4192, label: 'Tirupati (517501)' },
  { city: 'Tiruchanoor', area: 'Tiruchanoor Road', mandal: 'Tirupati Rural', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517503', lat: 13.6105, lng: 79.4480, label: 'Tiruchanoor, Tirupati (517503)' },
  { city: 'Alipiri', area: 'SVU Campus & Alipiri', mandal: 'Tirupati Urban', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517502', lat: 13.6355, lng: 79.4030, label: 'Alipiri, Tirupati (517502)' },
  { city: 'Karakambadi', area: 'Karakambadi & Kapila Theertham', mandal: 'Renigunta', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517507', lat: 13.6490, lng: 79.4520, label: 'Karakambadi, Tirupati (517507)' },
  { city: 'Renigunta', area: 'Renigunta Junction', mandal: 'Renigunta', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517520', lat: 13.6502, lng: 79.5125, label: 'Renigunta (517520)' },
  { city: 'Chandragiri', area: 'Chandragiri Town & Fort', mandal: 'Chandragiri', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517101', lat: 13.5880, lng: 79.3180, label: 'Chandragiri (517101)' },
  { city: 'Pakala', area: 'Pakala Railway Junction', mandal: 'Pakala', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517112', lat: 13.4573, lng: 79.1157, label: 'Pakala (517112)' },
  { city: 'Puttur', area: 'Main Bazar Road', mandal: 'Puttur', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517583', lat: 13.4419, lng: 79.5531, label: 'Puttur (517583)' },
  { city: 'Srikalahasti', area: 'Temple Town', mandal: 'Srikalahasti', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '517644', lat: 13.7498, lng: 79.6984, label: 'Srikalahasti (517644)' },
  { city: 'Sullurpeta', area: 'SHAR Road', mandal: 'Sullurpeta', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '524121', lat: 13.7003, lng: 80.0205, label: 'Sullurpeta (524121)' },
  { city: 'Gudur', area: 'Gudur Town', mandal: 'Gudur', district: 'Tirupati', state: 'Andhra Pradesh', pincode: '524101', lat: 14.1463, lng: 79.8504, label: 'Gudur (524101)' },
  { city: 'Chittoor', area: 'Gandhi Road', mandal: 'Chittoor', district: 'Chittoor', state: 'Andhra Pradesh', pincode: '517001', lat: 13.2172, lng: 79.1003, label: 'Chittoor (517001)' },
  { city: 'Palamaner', area: 'NH 42 Bypass', mandal: 'Palamaner', district: 'Chittoor', state: 'Andhra Pradesh', pincode: '517408', lat: 13.2000, lng: 78.7500, label: 'Palamaner (517408)' },
  { city: 'Kuppam', area: 'Kuppam Town', mandal: 'Kuppam', district: 'Chittoor', state: 'Andhra Pradesh', pincode: '517425', lat: 12.7478, lng: 78.3422, label: 'Kuppam (517425)' },
  { city: 'Nagari', area: 'Ekambarakuppam & Nagari', mandal: 'Nagari', district: 'Chittoor', state: 'Andhra Pradesh', pincode: '517590', lat: 13.3189, lng: 79.5855, label: 'Nagari (517590)' },
  { city: 'Madanapalle', area: 'CTM Road', mandal: 'Madanapalle', district: 'Annamayya', state: 'Andhra Pradesh', pincode: '517325', lat: 13.5503, lng: 78.5029, label: 'Madanapalle (517325)' },
  { city: 'Pileru', area: 'Tirupati Main Road', mandal: 'Pileru', district: 'Annamayya', state: 'Andhra Pradesh', pincode: '517214', lat: 13.6552, lng: 78.9477, label: 'Pileru (517214)' },
  { city: 'Rayachoti', area: 'Kadapa Road', mandal: 'Rayachoti', district: 'Annamayya', state: 'Andhra Pradesh', pincode: '516269', lat: 14.0528, lng: 78.7517, label: 'Rayachoti (516269)' },
  { city: 'Nellore', area: 'Magunta Layout', mandal: 'Nellore Urban', district: 'SPSR Nellore', state: 'Andhra Pradesh', pincode: '524003', lat: 14.4426, lng: 79.9865, label: 'Nellore (524003)' },
  { city: 'Kadapa', area: 'Seven Roads Circle', mandal: 'Kadapa', district: 'YSR Kadapa', state: 'Andhra Pradesh', pincode: '516001', lat: 14.4673, lng: 78.8242, label: 'Kadapa (516001)' },
  { city: 'Proddatur', area: 'Gandhi Road', mandal: 'Proddatur', district: 'YSR Kadapa', state: 'Andhra Pradesh', pincode: '516360', lat: 14.7502, lng: 78.5481, label: 'Proddatur (516360)' },
  { city: 'Vijayawada', area: 'Benz Circle', mandal: 'Vijayawada Urban', district: 'NTR', state: 'Andhra Pradesh', pincode: '520010', lat: 16.5062, lng: 80.6480, label: 'Vijayawada (520010)' },
  { city: 'Guntur', area: 'Brodipet', mandal: 'Guntur West', district: 'Guntur', state: 'Andhra Pradesh', pincode: '522002', lat: 16.3067, lng: 80.4365, label: 'Guntur (522002)' },
  { city: 'Visakhapatnam', area: 'MVP Colony', mandal: 'Visakhapatnam Urban', district: 'Visakhapatnam', state: 'Andhra Pradesh', pincode: '530017', lat: 17.7386, lng: 83.3372, label: 'Visakhapatnam (530017)' },
  { city: 'Rajahmundry', area: 'Danavaipeta', mandal: 'Rajamahendravaram', district: 'East Godavari', state: 'Andhra Pradesh', pincode: '533103', lat: 17.0005, lng: 81.8040, label: 'Rajahmundry (533103)' },
  { city: 'Kakinada', area: 'Bhanugudi Junction', mandal: 'Kakinada Urban', district: 'Kakinada', state: 'Andhra Pradesh', pincode: '533003', lat: 16.9891, lng: 82.2475, label: 'Kakinada (533003)' },
  { city: 'Ongole', area: 'Trunk Road', mandal: 'Ongole', district: 'Prakasam', state: 'Andhra Pradesh', pincode: '523001', lat: 15.5057, lng: 80.0499, label: 'Ongole (523001)' },
  { city: 'Kurnool', area: 'Raj Vihar Circle', mandal: 'Kurnool Urban', district: 'Kurnool', state: 'Andhra Pradesh', pincode: '518001', lat: 15.8281, lng: 78.0373, label: 'Kurnool (518001)' },
  { city: 'Anantapur', area: 'Clock Tower', mandal: 'Anantapur', district: 'Anantapuramu', state: 'Andhra Pradesh', pincode: '515001', lat: 14.6819, lng: 77.6006, label: 'Anantapur (515001)' },
  { city: 'Srikakulam', area: 'GT Road', mandal: 'Srikakulam', district: 'Srikakulam', state: 'Andhra Pradesh', pincode: '532001', lat: 18.2949, lng: 83.8938, label: 'Srikakulam (532001)' },

  // Telangana
  { city: 'Hyderabad', area: 'Madhapur & HITEC City', mandal: 'Serilingampally', district: 'Rangareddy', state: 'Telangana', pincode: '500081', lat: 17.4486, lng: 78.3908, label: 'Hyderabad (500081)' },
  { city: 'Secunderabad', area: 'Paradise Circle', mandal: 'Secunderabad', district: 'Hyderabad', state: 'Telangana', pincode: '500003', lat: 17.4399, lng: 78.4983, label: 'Secunderabad (500003)' },
  { city: 'Warangal', area: 'Hanamkonda', mandal: 'Hanamkonda', district: 'Hanumakonda', state: 'Telangana', pincode: '506001', lat: 17.9689, lng: 79.5941, label: 'Warangal (506001)' },
  { city: 'Karimnagar', area: 'Tower Circle', mandal: 'Karimnagar', district: 'Karimnagar', state: 'Telangana', pincode: '505001', lat: 18.4386, lng: 79.1288, label: 'Karimnagar (505001)' },
  { city: 'Khammam', area: 'Wyra Road', mandal: 'Khammam Urban', district: 'Khammam', state: 'Telangana', pincode: '507001', lat: 17.2473, lng: 80.1514, label: 'Khammam (507001)' },
  { city: 'Nizamabad', area: 'Subhash Nagar', mandal: 'Nizamabad North', district: 'Nizamabad', state: 'Telangana', pincode: '503002', lat: 18.6725, lng: 78.0941, label: 'Nizamabad (503002)' },

  // Karnataka
  { city: 'Bengaluru', area: 'Indiranagar', mandal: 'Bengaluru East', district: 'Bengaluru Urban', state: 'Karnataka', pincode: '560038', lat: 12.9784, lng: 77.6408, label: 'Bengaluru (560038)' },
  { city: 'Mysuru', area: 'Vijayanagar', mandal: 'Mysuru', district: 'Mysuru', state: 'Karnataka', pincode: '570017', lat: 12.3375, lng: 76.6150, label: 'Mysuru (570017)' },
  { city: 'Mangaluru', area: 'Hampankatta', mandal: 'Mangaluru', district: 'Dakshina Kannada', state: 'Karnataka', pincode: '575001', lat: 12.8703, lng: 74.8426, label: 'Mangaluru (575001)' },
  { city: 'Hubballi', area: 'Vidyanagar', mandal: 'Hubballi Urban', district: 'Dharwad', state: 'Karnataka', pincode: '580021', lat: 15.3647, lng: 75.1240, label: 'Hubballi (580021)' },

  // Tamil Nadu & Puducherry
  { city: 'Chennai', area: 'T. Nagar', mandal: 'Mambalam', district: 'Chennai', state: 'Tamil Nadu', pincode: '600017', lat: 13.0418, lng: 80.2341, label: 'Chennai (600017)' },
  { city: 'Vellore', area: 'Katpadi', mandal: 'Katpadi', district: 'Vellore', state: 'Tamil Nadu', pincode: '632007', lat: 12.9698, lng: 79.1559, label: 'Vellore (632007)' },
  { city: 'Coimbatore', area: 'RS Puram', mandal: 'Coimbatore South', district: 'Coimbatore', state: 'Tamil Nadu', pincode: '641002', lat: 11.0085, lng: 76.9510, label: 'Coimbatore (641002)' },
  { city: 'Madurai', area: 'KK Nagar', mandal: 'Madurai North', district: 'Madurai', state: 'Tamil Nadu', pincode: '625020', lat: 9.9312, lng: 78.1460, label: 'Madurai (625020)' },
  { city: 'Tiruchirappalli', area: 'Thillai Nagar', mandal: 'Trichy West', district: 'Tiruchirappalli', state: 'Tamil Nadu', pincode: '620018', lat: 10.8240, lng: 78.6856, label: 'Tiruchirappalli (620018)' },
  { city: 'Puducherry', area: 'White Town', mandal: 'Pondicherry', district: 'Puducherry', state: 'Puducherry', pincode: '605001', lat: 11.9341, lng: 79.8306, label: 'Puducherry (605001)' },

  // Kerala
  { city: 'Kochi', area: 'Edappally', mandal: 'Kanayannur', district: 'Ernakulam', state: 'Kerala', pincode: '682024', lat: 10.0261, lng: 76.3125, label: 'Kochi (682024)' },
  { city: 'Thiruvananthapuram', area: 'Kowdiar', mandal: 'Thiruvananthapuram', district: 'Thiruvananthapuram', state: 'Kerala', pincode: '695003', lat: 8.5241, lng: 76.9600, label: 'Thiruvananthapuram (695003)' },

  // Maharashtra & Goa
  { city: 'Mumbai', area: 'Andheri West', mandal: 'Andheri', district: 'Mumbai Suburban', state: 'Maharashtra', pincode: '400053', lat: 19.1363, lng: 72.8277, label: 'Mumbai (400053)' },
  { city: 'Pune', area: 'Kothrud', mandal: 'Pune City', district: 'Pune', state: 'Maharashtra', pincode: '411038', lat: 18.5074, lng: 73.8077, label: 'Pune (411038)' },
  { city: 'Nagpur', area: 'Dharampeth', mandal: 'Nagpur Urban', district: 'Nagpur', state: 'Maharashtra', pincode: '440010', lat: 21.1458, lng: 79.0600, label: 'Nagpur (440010)' },
  { city: 'Nashik', area: 'College Road', mandal: 'Nashik', district: 'Nashik', state: 'Maharashtra', pincode: '422005', lat: 20.0059, lng: 73.7600, label: 'Nashik (422005)' },
  { city: 'Panaji', area: 'Miramar', mandal: 'Tiswadi', district: 'North Goa', state: 'Goa', pincode: '403001', lat: 15.4909, lng: 73.8278, label: 'Panaji (403001)' },

  // Gujarat, Rajasthan, MP, Chhattisgarh
  { city: 'Ahmedabad', area: 'Navrangpura', mandal: 'Ahmedabad City', district: 'Ahmedabad', state: 'Gujarat', pincode: '380009', lat: 23.0365, lng: 72.5611, label: 'Ahmedabad (380009)' },
  { city: 'Surat', area: 'Adajan', mandal: 'Chorasi', district: 'Surat', state: 'Gujarat', pincode: '395009', lat: 21.1959, lng: 72.7933, label: 'Surat (395009)' },
  { city: 'Jaipur', area: 'Malviya Nagar', mandal: 'Sanganer', district: 'Jaipur', state: 'Rajasthan', pincode: '302017', lat: 26.8549, lng: 75.8243, label: 'Jaipur (302017)' },
  { city: 'Udaipur', area: 'Fateh Sagar', mandal: 'Girwa', district: 'Udaipur', state: 'Rajasthan', pincode: '313001', lat: 24.5854, lng: 73.7125, label: 'Udaipur (313001)' },
  { city: 'Bhopal', area: 'MP Nagar', mandal: 'Huzur', district: 'Bhopal', state: 'Madhya Pradesh', pincode: '462011', lat: 23.2313, lng: 77.4326, label: 'Bhopal (462011)' },
  { city: 'Indore', area: 'Vijay Nagar', mandal: 'Indore', district: 'Indore', state: 'Madhya Pradesh', pincode: '452010', lat: 22.7533, lng: 75.8937, label: 'Indore (452010)' },
  { city: 'Raipur', area: 'Civil Lines', mandal: 'Raipur', district: 'Raipur', state: 'Chhattisgarh', pincode: '492001', lat: 21.2420, lng: 81.6510, label: 'Raipur (492001)' },

  // North India: Delhi, UP, Haryana, Punjab, Chandigarh, HP, UK, J&K
  { city: 'New Delhi', area: 'Connaught Place', mandal: 'New Delhi', district: 'New Delhi', state: 'Delhi', pincode: '110001', lat: 28.6315, lng: 77.2167, label: 'New Delhi (110001)' },
  { city: 'Gurugram', area: 'DLF Cyber City', mandal: 'Gurugram', district: 'Gurugram', state: 'Haryana', pincode: '122002', lat: 28.4950, lng: 77.0895, label: 'Gurugram (122002)' },
  { city: 'Chandigarh', area: 'Sector 17', mandal: 'Chandigarh', district: 'Chandigarh', state: 'Chandigarh', pincode: '160017', lat: 30.7415, lng: 76.7834, label: 'Chandigarh (160017)' },
  { city: 'Ludhiana', area: 'Sarabha Nagar', mandal: 'Ludhiana West', district: 'Ludhiana', state: 'Punjab', pincode: '141001', lat: 30.8920, lng: 75.8220, label: 'Ludhiana (141001)' },
  { city: 'Shimla', area: 'The Mall', mandal: 'Shimla Urban', district: 'Shimla', state: 'Himachal Pradesh', pincode: '171001', lat: 31.1048, lng: 77.1734, label: 'Shimla (171001)' },
  { city: 'Dehradun', area: 'Rajpur Road', mandal: 'Dehradun', district: 'Dehradun', state: 'Uttarakhand', pincode: '248001', lat: 30.3256, lng: 78.0437, label: 'Dehradun (248001)' },
  { city: 'Srinagar', area: 'Lal Chowk', mandal: 'Srinagar', district: 'Srinagar', state: 'Jammu and Kashmir', pincode: '190001', lat: 34.0722, lng: 74.8099, label: 'Srinagar (190001)' },
  { city: 'Lucknow', area: 'Gomti Nagar', mandal: 'Lucknow', district: 'Lucknow', state: 'Uttar Pradesh', pincode: '226010', lat: 26.8542, lng: 80.9960, label: 'Lucknow (226010)' },
  { city: 'Noida', area: 'Sector 18', mandal: 'Dadri', district: 'Gautam Buddha Nagar', state: 'Uttar Pradesh', pincode: '201301', lat: 28.5708, lng: 77.3261, label: 'Noida (201301)' },
  { city: 'Varanasi', area: 'Lanka & Sigra', mandal: 'Varanasi Sadar', district: 'Varanasi', state: 'Uttar Pradesh', pincode: '221005', lat: 25.2800, lng: 82.9990, label: 'Varanasi (221005)' },

  // East & North-East India
  { city: 'Patna', area: 'Boring Road', mandal: 'Patna Sadar', district: 'Patna', state: 'Bihar', pincode: '800001', lat: 25.6093, lng: 85.1235, label: 'Patna (800001)' },
  { city: 'Ranchi', area: 'Lalpur', mandal: 'Ranchi', district: 'Ranchi', state: 'Jharkhand', pincode: '834001', lat: 23.3700, lng: 85.3350, label: 'Ranchi (834001)' },
  { city: 'Bhubaneswar', area: 'Saheed Nagar', mandal: 'Bhubaneswar', district: 'Khordha', state: 'Odisha', pincode: '751007', lat: 20.2913, lng: 85.8442, label: 'Bhubaneswar (751007)' },
  { city: 'Kolkata', area: 'Park Street', mandal: 'Kolkata', district: 'Kolkata', state: 'West Bengal', pincode: '700016', lat: 22.5514, lng: 88.3519, label: 'Kolkata (700016)' },
  { city: 'Guwahati', area: 'GS Road', mandal: 'Dispur', district: 'Kamrup Metropolitan', state: 'Assam', pincode: '781005', lat: 26.1445, lng: 91.7898, label: 'Guwahati (781005)' },
  { city: 'Gangtok', area: 'MG Marg', mandal: 'Gangtok', district: 'Gangtok', state: 'Sikkim', pincode: '737101', lat: 27.3314, lng: 88.6138, label: 'Gangtok (737101)' },
  { city: 'Imphal', area: 'Thangal Bazar', mandal: 'Imphal West', district: 'Imphal West', state: 'Manipur', pincode: '795001', lat: 24.8170, lng: 93.9368, label: 'Imphal (795001)' },
  { city: 'Shillong', area: 'Police Bazar', mandal: 'Mylliem', district: 'East Khasi Hills', state: 'Meghalaya', pincode: '793001', lat: 25.5788, lng: 91.8933, label: 'Shillong (793001)' },
];

export function formatLocationHierarchy(loc: UserLocation): string {
  const parts = [
    loc.city,
    loc.mandal && loc.mandal.toLowerCase() !== loc.city.toLowerCase() ? `${loc.mandal} (M)` : '',
    loc.district && loc.district.toLowerCase() !== loc.city.toLowerCase() ? `${loc.district} Dist` : '',
    loc.state || '',
  ].filter(Boolean);
  return `${parts.join(', ')}${loc.pincode ? ` - ${loc.pincode}` : ''}`;
}

export function approximateCoordsForIndiaPlace(
  pincode?: string,
  state?: string,
  district?: string
): { lat: number; lng: number; inferredState?: string; inferredRegion?: string } {
  // Check exact district or state match in PRESET_LOCATIONS first
  if (district) {
    const distLow = district.trim().toLowerCase();
    const distMatch = PRESET_LOCATIONS.find(
      (p) => (p.district || '').toLowerCase() === distLow || p.city.toLowerCase() === distLow
    );
    if (distMatch) {
      const jitter = pincode && /^\d{6}$/.test(pincode) ? (parseInt(pincode.slice(-2), 10) - 50) * 0.0015 : 0;
      return {
        lat: Number((distMatch.lat + jitter).toFixed(4)),
        lng: Number((distMatch.lng + jitter).toFixed(4)),
        inferredState: distMatch.state,
        inferredRegion: distMatch.district,
      };
    }
  }

  let resolvedState = state || '';
  let resolvedRegion = district || '';

  if (pincode && /^\d{2}/.test(pincode)) {
    const prefix2 = parseInt(pincode.slice(0, 2), 10);
    const hit = PIN_PREFIX_STATES.find((r) => prefix2 >= r.min && prefix2 <= r.max);
    if (hit) {
      if (!resolvedState) resolvedState = hit.state;
      if (!resolvedRegion) resolvedRegion = hit.region;
    }
  }

  const stateKey = Object.keys(STATE_COORDS).find(
    (k) => k.toLowerCase() === resolvedState.trim().toLowerCase()
  );
  const base = stateKey ? STATE_COORDS[stateKey] : STATE_COORDS['Andhra Pradesh'];
  const jitterLat =
    pincode && /^\d{6}$/.test(pincode) ? (parseInt(pincode.slice(3, 6), 10) - 500) * 0.0008 : 0;
  const jitterLng =
    pincode && /^\d{6}$/.test(pincode) ? (parseInt(pincode.slice(2, 5), 10) - 500) * 0.0008 : 0;

  return {
    lat: Number((base.lat + jitterLat).toFixed(4)),
    lng: Number((base.lng + jitterLng).toFixed(4)),
    inferredState: stateKey || resolvedState || 'India',
    inferredRegion: resolvedRegion,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function suggestNearestCity(lat: number, lng: number): UserLocation & { distanceKm: number } {
  let best = PRESET_LOCATIONS[0];
  let bestDist = Infinity;
  for (const loc of PRESET_LOCATIONS) {
    const d = haversineKm(lat, lng, loc.lat, loc.lng);
    if (d < bestDist) {
      bestDist = d;
      best = loc;
    }
  }
  return { ...best, distanceKm: bestDist };
}

export function searchLocations(query: string): UserLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return PRESET_LOCATIONS.slice(0, 12);

  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const matches = PRESET_LOCATIONS.filter((loc) => {
    const haystack = `${loc.city} ${loc.area} ${loc.mandal || ''} ${loc.district || ''} ${loc.state || ''} ${loc.pincode}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });

  if (matches.length > 0) return matches.slice(0, 15);

  if (/^\d{3,6}$/.test(q)) {
    const pinPrefix = PRESET_LOCATIONS.filter((l) => l.pincode.startsWith(q.slice(0, 3)));
    if (/^[1-8]\d{5}$/.test(q)) {
      const approx = approximateCoordsForIndiaPlace(q);
      const st = approx.inferredState || 'India';
      const dist = approx.inferredRegion || st;
      return [
        {
          city: `PIN ${q}`,
          area: `All-India Postal Zone ${q}`,
          mandal: dist,
          district: dist,
          state: st,
          pincode: q,
          lat: approx.lat,
          lng: approx.lng,
          label: `${q} (${st})`,
        },
        ...pinPrefix.slice(0, 4),
      ];
    }
    return pinPrefix.slice(0, 10);
  }

  return [];
}

export function resolveLocationQuery(query: string): UserLocation | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const exact = PRESET_LOCATIONS.find(
    (loc) =>
      loc.pincode.toLowerCase() === q ||
      loc.city.toLowerCase() === q ||
      loc.label.toLowerCase() === q
  );
  if (exact) return exact;

  const searched = searchLocations(query);
  if (searched.length > 0) return searched[0];

  if (/^[1-8]\d{5}$/.test(q)) {
    const approx = approximateCoordsForIndiaPlace(q);
    const st = approx.inferredState || 'India';
    return {
      city: `PIN ${q}`,
      area: `${approx.inferredRegion || st}`,
      mandal: approx.inferredRegion || st,
      district: approx.inferredRegion || st,
      state: st,
      pincode: q,
      lat: approx.lat,
      lng: approx.lng,
      label: `PIN ${q} (${st})`,
    };
  }
  return null;
}

export function getGoogleMapsPinUrl(lat: number, lng: number, label?: string): string {
  const q = label ? `${lat},${lng} (${label})` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function getGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: 'driving',
  });
  if (originLat !== undefined && originLng !== undefined) {
    params.set('origin', `${originLat},${originLng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function getGoogleMapsEmbedUrl(lat: number, lng: number, zoom = 15): string {
  return `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}

export function getMapplsPinUrl(lat: number, lng: number, label?: string): string {
  const q = label ? encodeURIComponent(label) : `${lat},${lng}`;
  return `https://maps.mappls.com/?lat=${lat}&lng=${lng}&q=${q}`;
}

export function getMapplsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  if (originLat !== undefined && originLng !== undefined) {
    return `https://maps.mappls.com/direction/${originLat},${originLng}/${destLat},${destLng}`;
  }
  return `https://maps.mappls.com/?lat=${destLat}&lng=${destLng}`;
}
