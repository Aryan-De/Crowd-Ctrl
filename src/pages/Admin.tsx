import { useState, useEffect, useRef } from 'react';
import { AlertTriangle, ShieldAlert, Users, Maximize2, Camera, Play, Pause, Upload, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useCrowd } from '../context/CrowdContext';
import * as tf from '@tensorflow/tfjs';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-backend-webgl';

// Constants for density limits (people per square meter)
const SAFE_DENSITY = 2.4;
const CRITICAL_DENSITY = 2.6;
const HAZARD_DENSITY = 3.0;

export default function Admin() {
  const { crowdCount, setCrowdCount } = useCrowd();
  const [isPlaying, setIsPlaying] = useState(true);
  const [sourceType, setSourceType] = useState<'live' | 'upload'>('live');
  const [selectedCamera, setSelectedCamera] = useState('cam1');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  
  const [area, setArea] = useState<number>(50);
  const [isEditingArea, setIsEditingArea] = useState(false);
  const [tempArea, setTempArea] = useState<string>("50");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  const [showKeypoints, setShowKeypoints] = useState(true);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const requestRef = useRef<number | null>(null);

  const safeCapacity = Math.round(area * SAFE_DENSITY);
  const criticalCapacity = Math.round(area * CRITICAL_DENSITY);
  const hazardCapacity = Math.round(area * HAZARD_DENSITY);

  // Load TensorFlow Model
  useEffect(() => {
    const loadModel = async () => {
      try {
        await tf.ready();
        const detectorConfig = { modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING };
        const detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, detectorConfig);
        detectorRef.current = detector;
        setModelLoaded(true);
      } catch (error) {
        console.error("Error loading model:", error);
      }
    };
    loadModel();
  }, []);

  // Handle Video Source
  useEffect(() => {
    let active = true;
    setCameraError(null);

    if (sourceType === 'upload' && uploadedFile) {
      const url = URL.createObjectURL(uploadedFile);
      setVideoUrl(url);
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      return () => {
        active = false;
        URL.revokeObjectURL(url);
      };
    } else if (sourceType === 'live') {
      setVideoUrl(null);
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: true })
          .then(stream => {
            if (!active) {
              stream.getTracks().forEach(track => track.stop());
              return;
            }
            if (videoRef.current) {
              videoRef.current.srcObject = stream;
            }
          })
          .catch(err => {
            if (active) {
              console.error("Error accessing webcam:", err);
              setCameraError("Could not access webcam. Please ensure camera permissions are granted in your browser.");
            }
          });
      } else {
        setCameraError("Webcam access is not supported in this browser.");
      }

      return () => {
        active = false;
        if (videoRef.current && videoRef.current.srcObject) {
          const stream = videoRef.current.srcObject as MediaStream;
          stream.getTracks().forEach(track => track.stop());
          videoRef.current.srcObject = null;
        }
      };
    }
  }, [sourceType, uploadedFile]);

  // Handle Play/Pause
  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            if (e.name !== 'AbortError') {
              console.error("Video play error:", e);
            }
          });
        }
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying, videoUrl, sourceType]);

  const handleAreaSave = () => {
    const parsed = parseFloat(tempArea);
    if (!isNaN(parsed) && parsed > 0) {
      setArea(parsed);
    } else {
      setTempArea(area.toString());
    }
    setIsEditingArea(false);
  };

  // Run Detection
  useEffect(() => {
    const detect = async () => {
      if (!isPlaying || !modelLoaded || !videoRef.current || !canvasRef.current || !detectorRef.current) {
        requestRef.current = requestAnimationFrame(detect);
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');

      if (video.readyState === 4 && ctx) {
        // Match canvas dimensions to video
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        try {
          const poses = await detectorRef.current.estimatePoses(video);
          
          // Filter poses by confidence
          const validPoses = poses.filter(pose => {
             return pose.score && pose.score > 0.2;
          });

          setCrowdCount(validPoses.length);

          ctx.clearRect(0, 0, canvas.width, canvas.height);

          validPoses.forEach(pose => {
            // Draw Keypoints
            if (showKeypoints) {
              pose.keypoints.forEach(keypoint => {
                if (keypoint.score && keypoint.score > 0.3) {
                  ctx.beginPath();
                  ctx.arc(keypoint.x, keypoint.y, 4, 0, 2 * Math.PI);
                  ctx.fillStyle = '#10b981';
                  ctx.fill();
                }
              });
            }

            // Draw bounding box if available
            if (showBoundingBoxes && pose.box) {
              const { xMin, yMin, width, height } = pose.box;
              ctx.strokeStyle = validPoses.length >= hazardCapacity ? '#ef4444' : validPoses.length >= criticalCapacity ? '#eab308' : '#3b82f6';
              ctx.lineWidth = 2;
              ctx.strokeRect(xMin, yMin, width, height);
            }
          });
        } catch (error) {
          console.error("Detection error:", error);
        }
      }

      requestRef.current = requestAnimationFrame(detect);
    };

    requestRef.current = requestAnimationFrame(detect);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, modelLoaded, hazardCapacity, criticalCapacity, setCrowdCount, showKeypoints, showBoundingBoxes]);

  const getStatusLevel = () => {
    if (crowdCount >= hazardCapacity) return 'hazard';
    if (crowdCount >= criticalCapacity) return 'critical';
    return 'safe';
  };

  const status = getStatusLevel();

  return (
    <div className={cn(
      "flex-1 overflow-y-auto p-6 transition-all duration-500",
      status === 'hazard' && "shadow-[inset_0_0_100px_rgba(239,68,68,0.5)] border-4 border-red-500",
      status === 'critical' && "shadow-[inset_0_0_100px_rgba(234,179,8,0.4)] border-4 border-yellow-500",
      status === 'safe' && "border-4 border-transparent"
    )}>
      
      {/* Alert Banner */}
      {status === 'hazard' && (
        <div className="bg-red-600 text-white p-4 rounded-lg mb-6 flex items-center shadow-lg animate-pulse">
          <ShieldAlert className="w-8 h-8 mr-4 flex-shrink-0" />
          <div>
            <h2 className="text-xl font-bold uppercase tracking-wider">High Chance of Stampede</h2>
            <p>Hazard capacity exceeded ({crowdCount} / {hazardCapacity}). Immediate intervention required!</p>
          </div>
        </div>
      )}

      {status === 'critical' && (
        <div className="bg-yellow-500 text-white p-4 rounded-lg mb-6 flex items-center shadow-lg">
          <AlertTriangle className="w-8 h-8 mr-4 flex-shrink-0" />
          <div>
            <h2 className="text-xl font-bold uppercase tracking-wider">Stampede Might Occur</h2>
            <p>Critical capacity reached ({crowdCount} / {criticalCapacity}). Prepare crowd control measures.</p>
          </div>
        </div>
      )}

      <div className="flex flex-col xl:flex-row gap-6 h-full">
        {/* Main Video Feed */}
        <div className="flex-1 flex flex-col">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white flex items-center">
              {sourceType === 'live' ? <Camera className="mr-2" /> : <Upload className="mr-2" />} 
              {sourceType === 'live' ? 'Live Surveillance' : 'Uploaded Footage'}
            </h1>
            
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="flex bg-white dark:bg-neutral-800 rounded-lg p-1 shadow-sm border border-neutral-200 dark:border-neutral-700">
                <button
                  onClick={() => setSourceType('live')}
                  className={`flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    sourceType === 'live' 
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' 
                      : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-700'
                  }`}
                >
                  Live Cam
                </button>
                <button
                  onClick={() => setSourceType('upload')}
                  className={`flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    sourceType === 'upload' 
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' 
                      : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-700'
                  }`}
                >
                  Upload
                </button>
              </div>

              {sourceType === 'live' ? (
                <select 
                  value={selectedCamera}
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2"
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
                  className="block w-full text-sm text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-700 rounded-lg cursor-pointer bg-white dark:bg-neutral-800 focus:outline-none file:mr-2 file:py-1.5 file:px-3 file:rounded-l-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700"
                />
              )}

              <div className="flex gap-2 ml-auto sm:ml-0">
                <button 
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="p-2 bg-neutral-200 dark:bg-neutral-700 rounded-md hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
                <button className="p-2 bg-neutral-200 dark:bg-neutral-700 rounded-md hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200">
                  <Maximize2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          <div className="relative flex-1 bg-black rounded-xl overflow-hidden min-h-[500px] border border-neutral-800 shadow-2xl">
            {/* Video Background */}
            <video 
              ref={videoRef}
              src={sourceType === 'upload' ? videoUrl || undefined : undefined}
              className={cn(
                "absolute inset-0 w-full h-full object-cover",
                (!modelLoaded || (!videoUrl && sourceType === 'upload')) ? "opacity-0" : "opacity-100"
              )}
              autoPlay
              loop
              muted
              playsInline
            />
            
            {(!modelLoaded || (!videoUrl && sourceType === 'upload') || cameraError) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-900 text-white z-10 p-6 text-center">
                {cameraError ? (
                  <>
                    <AlertTriangle className="w-12 h-12 mb-4 text-red-500" />
                    <p className="text-lg font-medium text-red-400">Camera Error</p>
                    <p className="text-sm text-neutral-400 mt-2 max-w-md">{cameraError}</p>
                  </>
                ) : !modelLoaded ? (
                  <>
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <p className="text-lg font-medium">Loading AI Model...</p>
                    <p className="text-sm text-neutral-400 mt-2">This may take a few seconds</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-10 h-10 mb-4 text-neutral-500" />
                    <p className="text-lg font-medium">Please upload a video</p>
                  </>
                )}
              </div>
            )}
            
            {/* Overlay for annotations */}
            <canvas 
              ref={canvasRef} 
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />

            {/* OSD (On Screen Display) */}
            <div className="absolute top-4 left-4 flex flex-col gap-2">
              <div className="bg-black/60 backdrop-blur-sm text-white px-3 py-1 rounded text-sm font-mono flex items-center">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse mr-2"></span>
                {sourceType === 'live' ? `CAM_${selectedCamera.toUpperCase()}` : (uploadedFile?.name || 'UPLOADED_VIDEO')}
              </div>
              <div className="bg-black/60 backdrop-blur-sm text-white px-3 py-1 rounded text-sm font-mono">
                {new Date().toLocaleTimeString()}
              </div>
            </div>

            <div className="absolute top-4 right-4">
              <div className={cn(
                "backdrop-blur-md px-4 py-2 rounded-lg border flex items-center gap-3",
                status === 'hazard' ? "bg-red-500/20 border-red-500 text-red-100" :
                status === 'critical' ? "bg-yellow-500/20 border-yellow-500 text-yellow-100" :
                "bg-green-500/20 border-green-500 text-green-100"
              )}>
                <Users className="w-6 h-6" />
                <div className="flex flex-col">
                  <span className="text-xs uppercase font-bold opacity-80">Live Count</span>
                  <span className="text-2xl font-black leading-none">{crowdCount}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Controls & Thresholds */}
        <div className="w-full xl:w-80 flex flex-col gap-6">
          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Area Dimensions</h3>
              {!isEditingArea ? (
                <button 
                  onClick={() => setIsEditingArea(true)}
                  className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  Edit
                </button>
              ) : (
                <button 
                  onClick={handleAreaSave}
                  className="text-sm text-green-600 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300"
                >
                  Save
                </button>
              )}
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-neutral-100 dark:border-neutral-700">
                <span className="text-neutral-500 dark:text-neutral-400">Total Area (sq m)</span>
                {isEditingArea ? (
                  <input 
                    type="number" 
                    value={tempArea}
                    onChange={(e) => setTempArea(e.target.value)}
                    className="w-24 px-2 py-1 text-right border border-neutral-300 dark:border-neutral-600 rounded bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white"
                    min="1"
                  />
                ) : (
                  <span className="font-mono font-medium text-neutral-900 dark:text-white">{area} sq m</span>
                )}
              </div>
              <div className="flex justify-between items-center py-2 border-b border-neutral-100 dark:border-neutral-700">
                <span className="text-neutral-500 dark:text-neutral-400">Density Limit</span>
                <span className="font-mono font-medium text-neutral-900 dark:text-white">{SAFE_DENSITY.toFixed(1)} p/sqm</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-neutral-500 dark:text-neutral-400">Current Density</span>
                <span className="font-mono font-medium text-neutral-900 dark:text-white">{(crowdCount / area).toFixed(1)} p/sqm</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-800 p-6 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 flex-1">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-6">Threshold Limits</h3>
            
            <div className="space-y-6">
              {/* Safe Limit */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm font-medium text-green-600 dark:text-green-400">Safe Capacity</span>
                  <span className="text-sm font-bold text-neutral-900 dark:text-white">{safeCapacity}</span>
                </div>
                <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full" style={{ width: `${Math.min(100, (crowdCount / safeCapacity) * 100)}%` }}></div>
                </div>
              </div>

              {/* Critical Limit */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm font-medium text-yellow-600 dark:text-yellow-400">Critical Capacity</span>
                  <span className="text-sm font-bold text-neutral-900 dark:text-white">{criticalCapacity}</span>
                </div>
                <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
                  <div className="bg-yellow-500 h-2 rounded-full" style={{ width: `${Math.min(100, (crowdCount / criticalCapacity) * 100)}%` }}></div>
                </div>
              </div>

              {/* Hazard Limit */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm font-medium text-red-600 dark:text-red-400">Hazard Capacity</span>
                  <span className="text-sm font-bold text-neutral-900 dark:text-white">{hazardCapacity}</span>
                </div>
                <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2">
                  <div className="bg-red-500 h-2 rounded-full" style={{ width: `${Math.min(100, (crowdCount / hazardCapacity) * 100)}%` }}></div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-700">
              <h4 className="text-sm font-medium text-neutral-500 dark:text-neutral-400 mb-4">AI Detection Settings</h4>
              <div className="space-y-3">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={showKeypoints}
                    onChange={(e) => setShowKeypoints(e.target.checked)}
                    className="form-checkbox h-4 w-4 text-blue-600 rounded border-neutral-300" 
                  />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Human Keypoints</span>
                </label>
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={showBoundingBoxes}
                    onChange={(e) => setShowBoundingBoxes(e.target.checked)}
                    className="form-checkbox h-4 w-4 text-blue-600 rounded border-neutral-300" 
                  />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Bounding Boxes</span>
                </label>
                <label className="flex items-center space-x-3 opacity-50 cursor-not-allowed">
                  <input type="checkbox" disabled className="form-checkbox h-4 w-4 text-blue-600 rounded border-neutral-300" />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Object Detection (Coming Soon)</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
