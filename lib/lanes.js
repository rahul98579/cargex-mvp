// Demo trade lanes used by the journey simulator.
// Waypoint format: [lat, lng, coastalCoverage(1|0)]  (coverage flag only matters for sea lanes)
const { prepare } = require('./geo');

const LANES = [
  {
    id: 'SHA-RTM', name: 'Shanghai → Rotterdam', mode: 'sea', speedKmh: 33,
    origin: 'Shanghai, CN (CNSHA)', dest: 'Rotterdam, NL (NLRTM)',
    points: [[31.23,121.49,1],[30.62,122.07,1],[27.5,121.6,1],[24.5,119.5,1],[21.8,114.5,1],[16,112.5,0],[10.5,109.8,0],[5.5,106,0],[1.25,104.0,1],[2.6,101.3,1],[4.5,98.9,1],[5.9,95.0,0],[5.8,81.0,1],[8,72,0],[12.5,58,0],[12.9,51.0,0],[12.4,45.2,0],[12.6,43.4,1],[16,41.5,0],[20,38.5,0],[24.5,35.8,0],[27.8,33.8,1],[29.9,32.55,1],[31.3,32.3,1],[33.3,28,0],[34.6,22,0],[36.2,15.5,1],[37.4,10.5,1],[37.5,4.0,0],[36.4,-2,1],[35.95,-5.6,1],[36.9,-9.5,1],[39.5,-9.9,1],[43.3,-9.6,1],[46.3,-6.5,0],[48.5,-5.4,1],[50.0,-1.5,1],[51.0,1.5,1],[51.95,4.05,1]],
  },
  {
    id: 'NSA-JEA', name: 'Nhava Sheva → Jebel Ali', mode: 'sea', speedKmh: 30,
    origin: 'Nhava Sheva, IN (INNSA)', dest: 'Jebel Ali, AE (AEJEA)',
    points: [[18.95,72.95,1],[19.0,71.5,1],[20.5,66,0],[23.2,60.5,0],[24.6,58.4,0],[25.6,56.9,1],[26.55,56.55,1],[26.1,55.5,1],[25.01,55.06,1]],
  },
  {
    id: 'DEL-BOM', name: 'Delhi → Mumbai (road)', mode: 'road', speedKmh: 55,
    origin: 'Delhi NCR warehouse, IN', dest: 'Bhiwandi, Mumbai, IN',
    points: [[28.61,77.21],[28.46,77.03],[27.55,76.6],[26.91,75.79],[26.45,74.64],[25.35,74.63],[24.58,73.71],[23.6,73.0],[23.02,72.57],[22.31,73.18],[21.17,72.83],[20.37,72.9],[19.30,73.06]],
  },
  {
    id: 'FRA-JFK', name: 'Frankfurt → New York JFK (air)', mode: 'air', speedKmh: 820,
    origin: 'Frankfurt Airport, DE (FRA)', dest: 'New York JFK, US (JFK)',
    points: [[50.04,8.56],[51.5,3],[53.5,-5],[55,-15],[55.5,-25],[54,-38],[50.5,-50],[46,-60],[42.5,-68],[40.64,-73.78]],
  },
  {
    id: 'MAA-SIN', name: 'Chennai → Singapore', mode: 'sea', speedKmh: 32,
    origin: 'Chennai, IN (INMAA)', dest: 'Singapore, SG (SGSIN)',
    points: [[13.08,80.29,1],[12.0,82.5,0],[9.5,87,0],[7.5,92,0],[6.2,95.0,0],[5.6,97.5,1],[4.2,99.4,1],[2.6,101.3,1],[1.27,103.83,1]],
  },
  {
    id: 'LAX-CHI', name: 'Los Angeles → Chicago (road)', mode: 'road', speedKmh: 65,
    origin: 'Los Angeles, CA, US', dest: 'Chicago, IL, US',
    deadZones: [[620, 760]],
    points: [[34.05,-118.24],[34.9,-117.02],[36.17,-115.14],[37.1,-113.58],[38.77,-112.08],[39.06,-108.55],[39.74,-104.99],[40.8,-100.0],[41.26,-95.94],[41.59,-93.62],[41.52,-90.58],[41.88,-87.63]],
  },
  {
    id: 'HAM-FXT', name: 'Hamburg → Felixstowe', mode: 'sea', speedKmh: 28,
    origin: 'Hamburg, DE (DEHAM)', dest: 'Felixstowe, GB (GBFXT)',
    points: [[53.54,9.97,1],[53.85,8.9,1],[54.05,7.7,1],[53.75,5.5,0],[53.2,3.6,0],[52.3,2.4,0],[51.95,1.6,1],[51.95,1.33,1]],
  },
  {
    id: 'BOM-BLR', name: 'Mumbai → Bengaluru (road)', mode: 'road', speedKmh: 50,
    origin: 'Bhiwandi, Mumbai, IN', dest: 'Bengaluru, IN',
    points: [[19.30,73.06],[19.08,72.88],[18.52,73.86],[17.68,74.0],[16.7,74.24],[15.85,74.5],[15.36,75.12],[14.46,75.92],[13.34,77.1],[12.97,77.59]],
  },
  {
    id: 'DXB-LHR', name: 'Dubai DXB → London LHR (air)', mode: 'air', speedKmh: 840,
    origin: 'Dubai Airport, AE (DXB)', dest: 'London Heathrow, GB (LHR)',
    points: [[25.25,55.36],[28.5,49],[32.5,43],[37,36.5],[41,28.5],[45.5,19],[48.5,11],[50.5,4],[51.47,-0.45]],
  },
].map(prepare);

const laneById = (id) => LANES.find((l) => l.id === id);

module.exports = { LANES, laneById };
