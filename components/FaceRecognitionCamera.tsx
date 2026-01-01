"use client";

import { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import { loadKnownFaces } from "@/utils/loadKnownFaces";

export default function FaceRecognitionCamera() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [faceMatcher, setFaceMatcher] = useState<faceapi.FaceMatcher | null>(null);
    const [persons, setPersons] = useState<any[]>([]);
    const [identified, setIdentified] = useState<any>(null);

    async function startCamera() {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) videoRef.current.srcObject = stream;
    }

    // ✅ MOVE init ABOVE useEffect
    async function init() {
        const MODEL_URL = "/models";

        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        const { labeledDescriptors, persons } = await loadKnownFaces();

        if (!labeledDescriptors.length) {
            console.error("❌ No face descriptors found. Check images & JSON.");
            return;
        }

        setPersons(persons);
        setFaceMatcher(new faceapi.FaceMatcher(labeledDescriptors, 0.5));

        startCamera();
    }

    useEffect(() => {
        init();
    }, []);



    function onPlay() {
        if (!faceMatcher) return; // ✅ important guard

        const video = videoRef.current!;
        const canvas = canvasRef.current!;
        const displaySize = { width: video.videoWidth, height: video.videoHeight };

        faceapi.matchDimensions(canvas, displaySize);

        setInterval(async () => {
            const detections = await faceapi
                .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withFaceDescriptors();

            const resized = faceapi.resizeResults(detections, displaySize);
            canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);

            resized.forEach(d => {
                const match = faceMatcher?.findBestMatch(d.descriptor);

                if (match) {
                    if (match.label === "unknown") {
                        // ✅ Face not recognized
                        setIdentified(null); // or set a special object
                        console.log("❌ Face not identified");
                    } else {
                        // ✅ Face recognized
                        const person = persons.find(p => p.id === match.label);
                        if (person) {
                            setIdentified(person);
                            new faceapi.draw.DrawBox(d.detection.box, { label: person.name }).draw(canvas);
                        }
                    }
                }
            });
        }, 300);
    }

    return (
        <div className="relative w-[640px]">
            <video ref={videoRef} autoPlay muted onPlay={onPlay} />
            <canvas ref={canvasRef} className="absolute top-0 left-0" />

            {identified ? (
                <div className="mt-4 border p-3 rounded">
                    <p><b>Name:</b> {identified.name}</p>
                    <p><b>Role:</b> {identified.role}</p>
                    <p><b>ID:</b> {identified.id}</p>
                </div>
            ) : (
                <div className="mt-4 border p-3 rounded text-red-500">
                    ❌ Face not identified
                </div>
            )}
        </div>
    );
}
