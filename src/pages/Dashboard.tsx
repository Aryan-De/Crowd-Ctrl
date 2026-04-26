import { useState } from 'react';
import * as XLSX from 'xlsx';
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { Camera, Upload, Users, TrendingUp, AlertTriangle, Shield, ShieldAlert, Download } from 'lucide-react';
import { useCrowd } from '../context/CrowdContext';

const averageCrowdData = [
  { day: 'Mon', avg: 85 },
  { day: 'Tue', avg: 92 },
  { day: 'Wed', avg: 88 },
  { day: 'Thu', avg: 105 },
  { day: 'Fri', avg: 125 },
  { day: 'Sat', avg: 150 },
  { day: 'Sun', avg: 140 },
];

const forecastData = [
  { time: '17:00', actual: 85, forecast: 80 },
  { time: '18:00', actual: 110, forecast: 115 },
  { time: '19:00', actual: null, forecast: 135 },
  { time: '20:00', actual: null, forecast: 100 },
  { time: '21:00', actual: null, forecast: 75 },
  { time: '22:00', actual: null, forecast: 40 },
];

export default function Dashboard() {
  const { crowdCount, crowdHistory } = useCrowd();
  const [sourceType, setSourceType] = useState<'live' | 'upload'>('live');
  const [selectedCamera, setSelectedCamera] = useState('cam1');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const safeCapacity = 120; // Default safe capacity for dashboard
  const criticalCapacity = 130;
  const hazardCapacity = 150;

  const getStatus = () => {
    if (crowdCount >= hazardCapacity) return { label: 'Hazard', color: 'text-red-600 dark:text-red-400', bg: 'bg-red-100 dark:bg-red-900/30', icon: ShieldAlert, desc: 'High chance of stampede' };
    if (crowdCount >= criticalCapacity) return { label: 'Critical', color: 'text-yellow-600 dark:text-yellow-400', bg: 'bg-yellow-100 dark:bg-yellow-900/30', icon: AlertTriangle, desc: 'Stampede might occur' };
    if (crowdCount >= safeCapacity) return { label: 'Elevated', color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-100 dark:bg-orange-900/30', icon: AlertTriangle, desc: 'Approaching critical capacity' };
    return { label: 'Safe', color: 'text-green-600 dark:text-green-400', bg: 'bg-green-100 dark:bg-green-900/30', icon: Shield, desc: 'Within safe limits' };
  };

  const status = getStatus();
  const StatusIcon = status.icon;

  const downloadExcel = () => {
    // Format live data
    const liveData = crowdHistory.map(d => ({
      Time: d.time,
      "Crowd Count": d.count
    }));

    // Format weekly average
    const weeklyAvg = averageCrowdData.map(d => ({
      Day: d.day,
      "Average Crowd": d.avg
    }));

    // Format forecast
    const forecast = forecastData.map(d => ({
      Time: d.time,
      "Actual Crowd": d.actual !== null ? d.actual : 'N/A',
      "Forecasted Crowd": d.forecast
    }));

    // Generate worksheets
    const wsLive = XLSX.utils.json_to_sheet(liveData.length > 0 ? liveData : [{ Time: 'No data', "Crowd Count": 0 }]);
    const wsAvg = XLSX.utils.json_to_sheet(weeklyAvg);
    const wsForecast = XLSX.utils.json_to_sheet(forecast);

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsLive, "Live Crowd Over Time");
    XLSX.utils.book_append_sheet(wb, wsAvg, "Weekly Average");
    XLSX.utils.book_append_sheet(wb, wsForecast, "Forecast Trend");

    // Save
    XLSX.writeFile(wb, `Crowd_Control_Data.xlsx`);
  };

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Crowd Dashboard</h1>
            <p className="text-neutral-500 dark:text-neutral-400">Monitor crowd metrics and trends</p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center w-full lg:w-auto">
            <button
              onClick={downloadExcel}
              className="flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors shadow-sm whitespace-nowrap"
            >
              <Download className="w-4 h-4 mr-2" />
              Export Data
            </button>

            <div className="flex bg-white dark:bg-neutral-800 rounded-lg p-1 shadow-sm border border-neutral-200 dark:border-neutral-700">
              <button
                onClick={() => setSourceType('live')}
                className={`flex items-center px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  sourceType === 'live' 
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' 
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-700'
                }`}
              >
                <Camera className="w-4 h-4 mr-2" />
                Live Cam
              </button>
              <button
                onClick={() => setSourceType('upload')}
                className={`flex items-center px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  sourceType === 'upload' 
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' 
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-700'
                }`}
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload Footage
              </button>
            </div>

            {sourceType === 'live' ? (
              <select 
                value={selectedCamera}
                onChange={(e) => setSelectedCamera(e.target.value)}
                className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-full sm:w-auto min-w-[200px]"
              >
                <option value="cam1">Cam 1 (Main Hall)</option>
                <option value="cam2">Cam 2 (North Entrance)</option>
                <option value="cam3">Cam 3 (Platform A)</option>
              </select>
            ) : (
              <input 
                type="file" 
                accept="video/*"
                onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                className="block w-full sm:w-auto text-sm text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-lg cursor-pointer bg-white dark:bg-neutral-800 focus:outline-none file:mr-4 file:py-2 file:px-4 file:rounded-l-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-neutral-700 dark:file:text-neutral-200"
              />
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Current Crowd</h3>
              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <div className="text-3xl font-bold text-neutral-900 dark:text-white">{crowdCount}</div>
            <p className="text-sm text-green-600 mt-2 flex items-center">
              <TrendingUp className="w-4 h-4 mr-1" />
              Live Updates
            </p>
          </div>
          
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Safe Capacity</h3>
              <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                <Shield className="w-4 h-4 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <div className="text-3xl font-bold text-neutral-900 dark:text-white">{safeCapacity}</div>
            <p className="text-sm text-neutral-500 mt-2">Maximum safe limit</p>
          </div>

          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Status</h3>
              <div className={`w-8 h-8 ${status.bg} rounded-full flex items-center justify-center`}>
                <StatusIcon className={`w-4 h-4 ${status.color}`} />
              </div>
            </div>
            <div className={`text-3xl font-bold ${status.color}`}>{status.label}</div>
            <p className="text-sm text-neutral-500 mt-2">{status.desc}</p>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Peak Crowd Over Time */}
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Live Crowd Over Time</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={crowdHistory.length > 0 ? crowdHistory : [{ time: '00:00', count: 0 }]}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', color: '#fff' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Average Crowd Over Time */}
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Average Crowd (Weekly)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={averageCrowdData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="day" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', color: '#fff' }}
                  />
                  <Line type="monotone" dataKey="avg" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, fill: '#8b5cf6' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Forecast Trend */}
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 lg:col-span-2">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Forecast Trend (Next 6 Hours)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecastData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="time" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', color: '#fff' }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="actual" name="Actual Crowd" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="forecast" name="Forecasted Crowd" stroke="#f59e0b" strokeWidth={3} strokeDasharray="5 5" dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
