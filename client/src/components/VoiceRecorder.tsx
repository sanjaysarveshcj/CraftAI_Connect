import { useState, useRef, useEffect } from "react";
import { Mic, Square, Play, Pause, RotateCcw, Upload } from "lucide-react";

interface VoiceRecorderProps {
  productId: string;
  initialAudioUrl?: string;
  initialTranscript?: string;
  onAudioChange: (audioUrl: string, transcript?: string, story?: string) => void;
}

export function VoiceRecorder({
  productId,
  initialAudioUrl,
  initialTranscript,
  onAudioChange,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | undefined>(initialAudioUrl);
  const [transcript, setTranscript] = useState<string | undefined>(
    initialTranscript
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [story, setStory] = useState("");
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 44100,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        } 
      });
      streamRef.current = stream;
      
      // Create AudioContext for WAV conversion
      audioContextRef.current = new AudioContext({ sampleRate: 44100 });
      
      // Remove the unused source variable - just create the context
      // The context is needed for proper audio processing
      
      // Configure MediaRecorder for WAV
      const options = { mimeType: 'audio/wav' };
      let mediaRecorder: MediaRecorder;
      
      try {
        mediaRecorder = new MediaRecorder(stream, options);
      } catch (e) {
        // Fallback to default format if WAV is not supported
        console.warn('WAV format not supported, using default format');
        mediaRecorder = new MediaRecorder(stream);
      }
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/wav"
        });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
        await uploadAudio(audioBlob);
        
        // Clean up audio context
        if (audioContextRef.current) {
          await audioContextRef.current.close();
          audioContextRef.current = null;
        }
        
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      mediaRecorder.start();
      setIsRecording(true);
      setDuration(0);

      timerRef.current = window.setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Unable to access microphone. Please check your permissions.");
    }
  }

  function pauseRecording() {
    if (mediaRecorderRef.current && isRecording) {
      if (isPaused) {
        mediaRecorderRef.current.resume();
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = window.setInterval(() => {
          setDuration((prev) => prev + 1);
        }, 1000);
      } else {
        mediaRecorderRef.current.pause();
        if (timerRef.current) clearInterval(timerRef.current);
      }
      setIsPaused(!isPaused);
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }

  async function uploadAudio(audioBlob: Blob) {
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        if (reader.result) {
          const base64Audio = reader.result as string;
          
          const response = await fetch("http://localhost:5001/api/upload-audio", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              audioData: base64Audio,
              productId: productId,
              fileName: `audio_${productId}_${Date.now()}.wav`
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const backendAudioUrl = `http://localhost:5001${data.audioUrl}`;
            setAudioUrl(backendAudioUrl);
            
            // Update with all available data
            const updatedTranscript = data.transcription || transcript;
            setTranscript(updatedTranscript);

            const updatedStory = data.story || story;
            setStory(updatedStory);
            
            // Pass all data to parent component - now with 3 parameters
            onAudioChange(backendAudioUrl, updatedTranscript, updatedStory);
          } else {
            throw new Error("Failed to upload audio to server");
          }
        }
        setUploading(false);
      };
      reader.readAsDataURL(audioBlob);
    } catch (error) {
      console.error("Error uploading audio:", error);
      alert("Failed to upload audio. Please try again.");
      setUploading(false);
    }
  }

  function playAudio() {
    if (audioUrl && audioPlayerRef.current) {
      if (isPlaying) {
        audioPlayerRef.current.pause();
        setIsPlaying(false);
      } else {
        audioPlayerRef.current.play();
        setIsPlaying(true);
      }
    }
  }

  function resetRecording() {
    setAudioUrl(undefined);
    setTranscript(undefined);
    setDuration(0);
    setIsPlaying(false);
  }

  function formatTime(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  return (
    <div>
      <label className="block text-sm font-medium text-amber-900 mb-2">
        Record Your Story
      </label>

      <div className="border-2 border-amber-300 rounded-lg p-6">
        <div className="mb-4 p-4 bg-amber-50 rounded-lg">
          <p className="text-sm font-medium text-amber-900 mb-2">
            Guiding Prompts:
          </p>
          <ul className="text-sm text-amber-700 space-y-1 list-disc list-inside">
            <li>What inspired this product?</li>
            <li>How did you create it?</li>
            <li>What traditions are behind it?</li>
            <li>What materials did you use?</li>
          </ul>
        </div>

        {!audioUrl ? (
          <div className="text-center">
            {isRecording && (
              <div className="mb-4">
                <div className="flex items-center justify-center gap-2 text-2xl font-mono text-amber-900">
                  <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                  {formatTime(duration)}
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-colors"
                >
                  <Mic className="w-5 h-5" />
                  Record
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={pauseRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-lg transition-colors"
                  >
                    <Pause className="w-5 h-5" />
                    {isPaused ? "Resume" : "Pause"}
                  </button>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg transition-colors"
                  >
                    <Square className="w-5 h-5" />
                    Stop
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div>
            <audio
              ref={audioPlayerRef}
              src={audioUrl}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />

            <div className="flex items-center justify-between mb-4 p-4 bg-green-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <Mic className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-green-900">
                    Recording Complete
                  </p>
                  <p className="text-sm text-green-700">
                    {formatTime(duration)} • WAV Format
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={playAudio}
                  className="p-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5" />
                  ) : (
                    <Play className="w-5 h-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetRecording}
                  className="p-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
              </div>
            </div>

            {uploading && (
              <div className="p-4 bg-blue-50 rounded-lg flex items-center gap-3 text-blue-700">
                <Upload className="w-5 h-5 animate-bounce" />
                <p>Uploading audio...</p>
              </div>
            )}

            {transcript && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-amber-900 mb-1">
                  Transcript (editable)
                </label>
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={6}
                  className="w-full px-4 py-2 border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            )}
            {story && (
            <div className="mt-4">
                <label className="block text-sm font-medium text-amber-900 mb-1">
                Story (editable)
                </label>
                <textarea
                value={story}
                onChange={(e) => setStory(e.target.value)}
                rows={8} // can make it slightly bigger for story
                className="w-full px-4 py-2 border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}