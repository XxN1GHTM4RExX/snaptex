import os
from supabase import create_client, Client

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")


def get_supabase_client(access_token: str = None) -> Client:
    """Returns a Supabase client. If a user access token is provided,
    it sets the authorization header to enforce Row Level Security (RLS).
    """
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise ValueError("Supabase environment variables (SUPABASE_URL, SUPABASE_KEY) are missing.")

    client = create_client(SUPABASE_URL, SUPABASE_KEY)

    if access_token:
        # Attach user token so Supabase knows who is executing the query
        client.postgrest.auth(access_token)

    return client


def save_transcription(
        filename: str,
        markdown_content: str,
        blur_score: float,
        whitening_enabled: bool,
        user_id: str,
        access_token: str
) -> dict:
    """Saves a transcription record to the Supabase database under the user's ID."""
    try:
        supabase = get_supabase_client(access_token=access_token)
        data = {
            "filename": filename,
            "markdown_content": markdown_content,
            "blur_score": blur_score,
            "whitening_enabled": whitening_enabled,
            "user_id": user_id
        }
        response = supabase.table("transcriptions").insert(data).execute()
        return response.data[0] if response.data else {}
    except Exception as e:
        print(f"Database insertion failed: {e}")
        return {}


def count_recent_uploads(access_token: str, user_id: str, since_iso: str) -> int | None:
    """Count a user's transcriptions created since `since_iso`.

    Returns None on any error so callers can fail open — a Supabase hiccup must
    never block uploads. RLS is enforced by the user token; the explicit user_id
    filter is defence in depth.
    """
    try:
        supabase = get_supabase_client(access_token=access_token)
        response = (
            supabase.table("transcriptions")
            .select("id", count="exact")
            .eq("user_id", user_id)
            .gte("created_at", since_iso)
            .execute()
        )
        if getattr(response, "count", None) is not None:
            return int(response.count)
        return len(response.data or [])
    except Exception as e:
        print(f"Upload count failed: {e}")
        return None


def fetch_recent_transcriptions(access_token: str, limit: int = 10) -> list:
    """Fetches the most recent transcriptions for the authenticated user."""
    try:
        supabase = get_supabase_client(access_token=access_token)
        response = supabase.table("transcriptions").select("*").order("created_at", desc=True).limit(limit).execute()
        return response.data or []
    except Exception as e:
        print(f"Database fetch failed: {e}")
        return []


_HISTORY_COLUMNS = "id, filename, created_at, blur_score, whitening_enabled"


def fetch_history_metadata(access_token: str, limit: int = 10) -> list:
    """T11: history rows WITHOUT markdown_content (base64 diagrams are huge).

    RLS is enforced by the user token, same as the other helpers.
    """
    try:
        supabase = get_supabase_client(access_token=access_token)
        response = (
            supabase.table("transcriptions")
            .select(_HISTORY_COLUMNS)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return response.data or []
    except Exception as e:
        print(f"History metadata fetch failed: {e}")
        return []


def fetch_transcription_content(transcription_id: str, access_token: str) -> dict | None:
    """T11: fetch one document's markdown_content on demand."""
    try:
        supabase = get_supabase_client(access_token=access_token)
        response = (
            supabase.table("transcriptions")
            .select("id, filename, markdown_content, created_at")
            .eq("id", transcription_id)
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        print(f"Transcription content fetch failed: {e}")
        return None


def update_transcription_filename(transcription_id: str, new_filename: str, access_token: str) -> dict:
    """Updates the filename of a specific transcription record in-place."""
    try:
        supabase = get_supabase_client(access_token=access_token)
        response = (
            supabase.table("transcriptions")
            .update({"filename": new_filename})
            .eq("id", transcription_id)
            .execute()
        )

        if response.data and len(response.data) > 0:
            return response.data[0]

        print(f"No matching row found for transcription ID: {transcription_id}")
        return None
    except Exception as e:
        print(f"Database update failed: {e}")
        return None


def update_transcription_content(
    transcription_id: str,
    markdown_content: str,
    filename: str | None,
    access_token: str
) -> dict:
    """Updates the markdown content (and optionally filename) of a transcription record."""
    try:
        supabase = get_supabase_client(access_token=access_token)
        payload = {"markdown_content": markdown_content}
        if filename is not None:
            payload["filename"] = filename

        response = (
            supabase.table("transcriptions")
            .update(payload)
            .eq("id", transcription_id)
            .execute()
        )
        if response.data and len(response.data) > 0:
            return response.data[0]
        return None
    except Exception as e:
        print(f"Database content update failed: {e}")
        return None