import * as faceapi from "face-api.js";

export async function loadKnownFaces() {
    const res = await fetch("/faces.json");
    const persons = await res.json();

    const labeledDescriptors: faceapi.LabeledFaceDescriptors[] = [];

    for (const person of persons) {
        const descriptors: Float32Array[] = [];

        for (const imgPath of person.images) {
            console.log("Loading image:", imgPath);

            const img = await faceapi.fetchImage(imgPath);

            const detection = await faceapi
                .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!detection) {
                console.warn("❌ No face detected in:", imgPath);
            } else {
                console.log("✅ Face detected:", person.name);
                descriptors.push(detection.descriptor);
            }
        }


        if (descriptors.length) {
            labeledDescriptors.push(
                new faceapi.LabeledFaceDescriptors(person.id, descriptors)
            );
        }
    }

    return { labeledDescriptors, persons };
}
