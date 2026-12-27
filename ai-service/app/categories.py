"""The six civic issue categories the AI understands."""

CATEGORIES = {
    "ROAD_DAMAGE": {"name": "Road potholes and damaged roads", "department": "ROADS", "severity": 0.60},
    "GARBAGE": {"name": "Garbage accumulation", "department": "SANITATION", "severity": 0.45},
    "WATER_LEAKAGE": {"name": "Water leakage", "department": "WATER", "severity": 0.55},
    "STREETLIGHT": {"name": "Damaged streetlight", "department": "ELECTRICAL", "severity": 0.50},
    "DRAINAGE": {"name": "Drainage and sewage problem", "department": "DRAINAGE", "severity": 0.65},
    "INFRASTRUCTURE": {"name": "Broken public infrastructure", "department": "PUBLIC_WORKS", "severity": 0.45},
}

# CLIP prompt ensemble per class. UNRELATED lets the model say "this is not a civic issue".
IMAGE_PROMPTS = {
    "ROAD_DAMAGE": [
        "a photo of a pothole in a road", "a photo of a damaged road with broken asphalt",
        "a road surface with deep cracks and holes", "a pothole filled with rainwater on a street",
    ],
    "GARBAGE": [
        "a photo of a pile of garbage on the street", "an overflowing rubbish bin",
        "litter and plastic waste dumped by the roadside", "a heap of trash bags on a pavement",
    ],
    "WATER_LEAKAGE": [
        "a photo of water leaking from a broken pipe", "a burst water main spraying water on a street",
        "a leaking public water tap", "clean water gushing from a damaged pipeline",
    ],
    "STREETLIGHT": [
        "a photo of a broken street light", "a damaged lamp post",
        "a street lamp on a pole", "a fallen street light pole with wires",
    ],
    "DRAINAGE": [
        "a photo of an overflowing sewer manhole", "a blocked open drain full of dirty water",
        "sewage flowing on a street", "a clogged storm drain", "an open manhole without a cover",
        "a broken manhole cover in the road", "a damaged round metal manhole lid on a pavement",
        "a deep open manhole hole in a street",
    ],
    "INFRASTRUCTURE": [
        "a photo of a broken park bench", "a collapsed footpath railing",
        "a damaged bus shelter", "a broken public playground", "a damaged public wall or footbridge",
    ],
    "UNRELATED": [
        "a selfie of a person", "a photo of food on a plate", "a photo of an indoor room",
        "a screenshot of a phone", "a photo of a pet animal", "a scanned document",
        "a landscape photo of nature", "a clean undamaged empty road", "a photo of a car",
        "a photo of a household object", "a close-up of a small object on a table", "a book cover",
        "a photo of furniture in an office", "a photo of clothes or shoes", "a photo of a tool or a toy",
    ],
}
