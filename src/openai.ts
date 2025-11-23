import OpenAI from "openai";
import Constants from "expo-constants";

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: (Constants.expoConfig?.extra?.openaiApiKey as string) || "YOUR_API_KEY_HERE",
});

export interface TimeEntryAnalysis {
  statement: string;
  success: boolean;
  error?: string;
}

export interface ExtractedEvent {
  title: string;
  description: string;
  startTime: string; // HH:MM format
  endTime: string; // HH:MM format
  tags: string[];
}

export interface PhotoAnalysisResult {
  events: ExtractedEvent[];
  success: boolean;
  error?: string;
}

/**
 * Analyzes a time entry and returns AI-generated insights
 * @param description - The description of the time entry
 * @param notes - Optional notes about the time entry
 * @param startTime - Start time of the entry
 * @param endTime - End time of the entry
 * @returns Promise with the AI analysis
 */
export async function analyzeTimeEntry(
  description: string,
  notes: string,
  startTime: Date,
  endTime: Date,
): Promise<TimeEntryAnalysis> {
  try {
    // Calculate duration in hours
    const durationMs = endTime.getTime() - startTime.getTime();
    const durationHours = (durationMs / (1000 * 60 * 60)).toFixed(2);

    // Build the prompt with entry details
    const prompt = `Analyze this time tracking entry and provide a brief, insightful statement about the time spent:

Description: ${description}
${notes ? `Notes: ${notes}` : ""}
Duration: ${durationHours} hours (${startTime.toLocaleTimeString()} - ${endTime.toLocaleTimeString()})

Provide a concise, encouraging statement (1-2 sentences) that reflects on the time spent, productivity, or offers a brief insight. Keep it positive and motivating.`;

    // Call OpenAI API
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a helpful assistant that provides brief, encouraging insights about time tracking entries. Keep responses to 1-2 sentences maximum.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 150,
    });

    const statement = response.choices[0]?.message?.content?.trim() || "";

    if (!statement) {
      throw new Error("No response received from OpenAI");
    }

    return {
      statement,
      success: true,
    };
  } catch (error: any) {
    console.error("Error analyzing time entry with OpenAI:", error);
    return {
      statement: "",
      success: false,
      error: error?.message || "Failed to analyze time entry",
    };
  }
}

/**
 * Analyzes a photo of a handwritten schedule and extracts time entries
 * @param base64Image - Base64 encoded image string
 * @param userTags - Optional array of user-defined tags to use for categorization
 * @returns Promise with extracted events
 */
export async function analyzeSchedulePhoto(
  base64Image: string,
  userTags?: string[]
): Promise<PhotoAnalysisResult> {
  try {
    // Get current time
    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    // Build tags instruction
    let tagsInstruction = "";
    if (userTags && userTags.length > 0) {
      tagsInstruction = `5. Tags - ONLY use tags from this list: [${userTags.map(tag => `"${tag}"`).join(", ")}]. Choose the most appropriate tags from this list for each event. If no tags fit, leave the tags array empty.`;
    } else {
      tagsInstruction = `5. Tags - infer categories like "development", "study", "meeting", "exercise", "work", or specific project names mentioned`;
    }

    const prompt = `Analyze this photo of a handwritten schedule/time log and extract all time entries.

CURRENT TIME: ${currentTime}

For each event, provide:
1. A clear, concise title (the event/activity name)
2. A description with any relevant notes or details mentioned
3. Start time in HH:MM format (24-hour)
4. End time in HH:MM format (24-hour) - if not explicitly written, infer it from the start time of the next event (use next event's start time minus one minute). If this is the FINAL event and no end time is written, use the current time (${currentTime}) as the end time.
${tagsInstruction}

Return ONLY a valid JSON object in this exact format, with no markdown formatting or additional text:
{
  "events": [
    {
      "title": "Event title",
      "description": "Detailed description and notes",
      "startTime": "09:00",
      "endTime": "10:30",
      "tags": ["development", "project-name"]
    }
  ]
}

Important:
- Extract ALL events visible in the image
- If NO events or schedules are found in the image, return: {"events": []}
- If end time is missing, infer from context or use reasonable duration
- Keep titles concise (2-5 words)
- Include relevant details in description
- Use appropriate tags based on the activity type
- ALWAYS return valid JSON only, no other text or explanations`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: prompt,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      max_tokens: 1500,
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content?.trim() || "";

    if (!content) {
      throw new Error("No response received from OpenAI");
    }

    // Remove markdown code blocks if present
    let jsonString = content;
    if (content.startsWith("```")) {
      jsonString = content.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    }

    // Parse the JSON response
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      throw new Error("Could not read the schedule from the image. Please try again with a clearer photo.");
    }

    if (!parsed.events || !Array.isArray(parsed.events)) {
      throw new Error("Could not find any schedule entries in the image");
    }

    // If no events found, return with a friendly message
    if (parsed.events.length === 0) {
      return {
        events: [],
        success: false,
        error: "No schedule entries found in the image. Please make sure your schedule is clearly visible.",
      };
    }

    // Validate each event has required fields
    const validatedEvents: ExtractedEvent[] = parsed.events.map(
      (event: any) => ({
        title: event.title || "Untitled Event",
        description: event.description || "",
        startTime: event.startTime || "09:00",
        endTime: event.endTime || "10:00",
        tags: Array.isArray(event.tags) ? event.tags : [],
      })
    );

    return {
      events: validatedEvents,
      success: true,
    };
  } catch (error: any) {
    console.error("Error analyzing schedule photo with OpenAI:", error);

    // Provide user-friendly error messages
    let userMessage = "Failed to analyze the schedule photo";
    if (error?.message && !error.message.includes("JSON")) {
      userMessage = error.message;
    } else if (error?.message?.includes("JSON")) {
      userMessage = "Could not read the schedule from the image. Please try again with a clearer photo.";
    }

    return {
      events: [],
      success: false,
      error: userMessage,
    };
  }
}
