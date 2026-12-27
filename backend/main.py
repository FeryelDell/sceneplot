import math
import os
import secrets
from collections import Counter
from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from auth import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    create_password_reset_token,
    decode_password_reset_token,
    get_current_user_id,
    hash_password,
    hash_reset_code,
    normalize_email,
    validate_email_format,
    validate_password_policy,
    verify_password,
    verify_reset_code_hash,
)
from database import (
    deserialize_json,
    get_db_connection,
    init_db,
    is_unique_violation,
    load_env,
    parse_utc_dt,
    serialize_json,
    utc_now,
)
from email_service import send_password_changed_alert, send_password_reset_code

load_env()

MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_MINUTES = 5
RESET_CODE_TTL_MINUTES = 10
RESET_CODE_COOLDOWN_SECONDS = 60
MAX_RESET_CODE_ATTEMPTS = 5


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Sceneplot API", lifespan=lifespan)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AuthRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class VerifyResetCodeRequest(BaseModel):
    email: str
    code: str


class ResetPasswordRequest(BaseModel):
    reset_token: str
    new_password: str


class ProjectPayload(BaseModel):
    title: str
    graph_data: dict = {"nodes": [], "edges": []}


@app.get("/health")
def health_check():
    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1;")
                cur.fetchone()
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


def _register_user(data: AuthRequest):
    email = validate_email_format(data.email)
    validate_password_policy(data.password)
    hashed_pw = hash_password(data.password)

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO users (email, password_hash, token_version, failed_login_attempts, locked_until)
                    VALUES (%s, %s, 1, 0, NULL)
                    RETURNING id, token_version;
                    """,
                    (email, hashed_pw),
                )
                row = cur.fetchone()
                user_id = row[0]
                token_version = 1 if row[1] is None else int(row[1])
            conn.commit()
        token = create_access_token(user_id, email, token_version)
        return {"access_token": token, "user": {"id": user_id, "email": email}}
    except Exception as e:
        if is_unique_violation(e):
            raise HTTPException(status_code=400, detail="Email already registered")
        raise HTTPException(status_code=500, detail=str(e))


def _login_user(data: AuthRequest):
    email = normalize_email(data.email)
    now = utc_now()

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, email, password_hash, token_version, failed_login_attempts, locked_until
                FROM users
                WHERE LOWER(email) = %s
                LIMIT 1;
                """,
                (email,),
            )
            row = cur.fetchone()

        if not row:
            # Equalize response timing against account enumeration
            verify_password(data.password, DUMMY_PASSWORD_HASH)
            raise HTTPException(status_code=401, detail="Invalid email or password")

        user_id, stored_email, password_hash, raw_tv, raw_attempts, raw_locked_until = row
        locked_until_dt = parse_utc_dt(raw_locked_until)

        if locked_until_dt is not None and locked_until_dt > now:
            remaining = max(1, math.ceil((locked_until_dt - now).total_seconds()))
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Too many failed attempts. Try again shortly.",
                    "retry_after": remaining,
                },
                headers={"Retry-After": str(remaining)},
            )

        if not verify_password(data.password, password_hash):
            prior_attempts = 0 if (locked_until_dt and locked_until_dt <= now) else int(raw_attempts or 0)
            next_attempts = prior_attempts + 1

            with conn.cursor() as cur:
                if next_attempts >= MAX_LOGIN_ATTEMPTS:
                    lock_expires = now + timedelta(minutes=LOCKOUT_MINUTES)
                    cur.execute(
                        """
                        UPDATE users
                        SET failed_login_attempts = %s, locked_until = %s
                        WHERE id = %s;
                        """,
                        (next_attempts, lock_expires, user_id),
                    )
                    conn.commit()
                    retry_after = LOCKOUT_MINUTES * 60
                    return JSONResponse(
                        status_code=429,
                        content={
                            "detail": "Too many failed attempts. Try again shortly.",
                            "retry_after": retry_after,
                        },
                        headers={"Retry-After": str(retry_after)},
                    )

                cur.execute(
                    """
                    UPDATE users
                    SET failed_login_attempts = %s, locked_until = NULL
                    WHERE id = %s;
                    """,
                    (next_attempts, user_id),
                )
            conn.commit()
            raise HTTPException(status_code=401, detail="Invalid email or password")

        if (raw_attempts or 0) > 0 or raw_locked_until is not None:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE users
                    SET failed_login_attempts = 0, locked_until = NULL
                    WHERE id = %s;
                    """,
                    (user_id,),
                )
            conn.commit()

    token_version = 1 if raw_tv is None else int(raw_tv)
    normalized_user_email = normalize_email(stored_email)
    token = create_access_token(user_id, normalized_user_email, token_version)
    return {"access_token": token, "user": {"id": user_id, "email": normalized_user_email}}


@app.post("/auth/register")
def auth_register(data: AuthRequest):
    return _register_user(data)


@app.post("/register", include_in_schema=False)
def legacy_register(data: AuthRequest):
    return _register_user(data)


@app.post("/auth/login")
def auth_login(data: AuthRequest):
    return _login_user(data)


@app.post("/login", include_in_schema=False)
def legacy_login(data: AuthRequest):
    return _login_user(data)


@app.post("/auth/logout")
def auth_logout(user_id: int = Depends(get_current_user_id)):
    return {"message": "Logged out successfully.", "user_id": user_id}


@app.post("/auth/logout-all")
def auth_logout_all(user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE users
                SET token_version = COALESCE(token_version, 1) + 1
                WHERE id = %s;
                """,
                (user_id,),
            )
        conn.commit()
    return {"message": "Signed out of all devices."}


@app.post("/auth/forgot-password")
async def auth_forgot_password(data: ForgotPasswordRequest):
    email = normalize_email(data.email)
    standard_response = {
        "message": "If an account exists for that email, a 6-digit verification code has been sent.",
        "cooldown_seconds": RESET_CODE_COOLDOWN_SECONDS,
    }
    if not email or "@" not in email:
        return standard_response

    now = utc_now()
    code_to_send = None
    target_email = None

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, email FROM users WHERE LOWER(email) = %s LIMIT 1;",
                (email,),
            )
            user_row = cur.fetchone()

            if user_row:
                user_id, stored_email = user_row
                cur.execute(
                    """
                    SELECT created_at
                    FROM password_reset_codes
                    WHERE user_id = %s
                    ORDER BY created_at DESC
                    LIMIT 1;
                    """,
                    (user_id,),
                )
                latest_row = cur.fetchone()
                latest_created = parse_utc_dt(latest_row[0]) if latest_row else None

                # Silently honor resend cooldown without leaking whether the email exists
                if latest_created is None or (now - latest_created).total_seconds() >= RESET_CODE_COOLDOWN_SECONDS:
                    cur.execute(
                        """
                        UPDATE password_reset_codes
                        SET used_at = %s
                        WHERE user_id = %s AND used_at IS NULL;
                        """,
                        (now, user_id),
                    )
                    code_to_send = f"{secrets.randbelow(1_000_000):06d}"
                    code_hash = hash_reset_code(user_id, code_to_send)
                    expires_at = now + timedelta(minutes=RESET_CODE_TTL_MINUTES)

                    cur.execute(
                        """
                        INSERT INTO password_reset_codes (user_id, code_hash, expires_at, attempts, used_at, created_at)
                        VALUES (%s, %s, %s, 0, NULL, %s);
                        """,
                        (user_id, code_hash, expires_at, now),
                    )
                    conn.commit()
                    target_email = normalize_email(stored_email)

    if code_to_send and target_email:
        await send_password_reset_code(
            target_email,
            code_to_send,
            expires_minutes=RESET_CODE_TTL_MINUTES,
        )

    return standard_response


@app.post("/auth/verify-reset-code")
def auth_verify_reset_code(data: VerifyResetCodeRequest):
    email = normalize_email(data.email)
    code = (data.code or "").strip()

    if len(code) != 6 or not code.isascii() or not code.isdigit():
        return JSONResponse(
            status_code=400,
            content={"detail": "Enter a valid 6-digit verification code."},
        )

    now = utc_now()

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM users WHERE LOWER(email) = %s LIMIT 1;",
                (email,),
            )
            user_row = cur.fetchone()
            if not user_row:
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Incorrect verification code.", "code_expired": True},
                )

            user_id = user_row[0]
            cur.execute(
                """
                SELECT id, code_hash, expires_at, attempts
                FROM password_reset_codes
                WHERE user_id = %s AND used_at IS NULL
                ORDER BY created_at DESC
                LIMIT 1;
                """,
                (user_id,),
            )
            code_row = cur.fetchone()

            if not code_row:
                return JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Verification code expired or already used. Request a new code.",
                        "code_expired": True,
                    },
                )

            code_id, stored_hash, raw_expires_at, raw_attempts = code_row
            expires_at_dt = parse_utc_dt(raw_expires_at)

            if expires_at_dt is None or expires_at_dt <= now:
                cur.execute(
                    "UPDATE password_reset_codes SET used_at = %s WHERE id = %s;",
                    (now, code_id),
                )
                conn.commit()
                return JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Verification code expired. Request a new code.",
                        "code_expired": True,
                    },
                )

            if not verify_reset_code_hash(user_id, code, stored_hash):
                next_attempts = int(raw_attempts or 0) + 1
                if next_attempts >= MAX_RESET_CODE_ATTEMPTS:
                    cur.execute(
                        """
                        UPDATE password_reset_codes
                        SET attempts = %s, used_at = %s
                        WHERE id = %s;
                        """,
                        (next_attempts, now, code_id),
                    )
                    conn.commit()
                    return JSONResponse(
                        status_code=400,
                        content={
                            "detail": "Too many incorrect attempts. Request a new code.",
                            "code_expired": True,
                        },
                    )

                cur.execute(
                    "UPDATE password_reset_codes SET attempts = %s WHERE id = %s;",
                    (next_attempts, code_id),
                )
                conn.commit()
                return JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Incorrect verification code.",
                        "attempts_left": MAX_RESET_CODE_ATTEMPTS - next_attempts,
                    },
                )

    reset_token = create_password_reset_token(user_id, code_id)
    return {"reset_token": reset_token}


@app.post("/auth/reset-password")
async def auth_reset_password(data: ResetPasswordRequest):
    try:
        user_id, code_id = decode_password_reset_token(data.reset_token)
    except ValueError:
        return JSONResponse(
            status_code=400,
            content={
                "detail": "Reset session expired. Request a new verification code.",
                "code_expired": True,
            },
        )

    validate_password_policy(data.new_password)
    now = utc_now()
    new_hash = hash_password(data.new_password)
    user_email = None

    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, expires_at, used_at
                FROM password_reset_codes
                WHERE id = %s AND user_id = %s
                LIMIT 1;
                """,
                (code_id, user_id),
            )
            code_row = cur.fetchone()

            if not code_row:
                return JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Reset code is no longer valid. Request a new code.",
                        "code_expired": True,
                    },
                )

            _, raw_expires_at, raw_used_at = code_row
            expires_at_dt = parse_utc_dt(raw_expires_at)

            if raw_used_at is not None or expires_at_dt is None or expires_at_dt <= now:
                return JSONResponse(
                    status_code=400,
                    content={
                        "detail": "Reset code has expired or already been used. Request a new code.",
                        "code_expired": True,
                    },
                )

            cur.execute("SELECT email FROM users WHERE id = %s;", (user_id,))
            user_row = cur.fetchone()
            if not user_row:
                return JSONResponse(
                    status_code=400,
                    content={"detail": "Account not found.", "code_expired": True},
                )
            user_email = normalize_email(user_row[0])

            cur.execute(
                """
                UPDATE users
                SET password_hash = %s,
                    token_version = COALESCE(token_version, 1) + 1,
                    failed_login_attempts = 0,
                    locked_until = NULL
                WHERE id = %s;
                """,
                (new_hash, user_id),
            )
            cur.execute(
                """
                UPDATE password_reset_codes
                SET used_at = %s
                WHERE id = %s;
                """,
                (now, code_id),
            )
        conn.commit()

    if user_email:
        await send_password_changed_alert(user_email)

    return {"message": "Password updated — all other sessions signed out."}


# --- EXISTING SCENEPLOT STORY ENDPOINTS (100% INTACT + LIVE GRAPH PREVIEW) ---

_PREVIEW_SVG_W = 280.0
_PREVIEW_SVG_H = 116.0
_PREVIEW_MAX_NODES = 36
_PREVIEW_MAX_EDGES = 48
_VALID_NODE_TYPES = {"dialogue", "narration", "action", "ending", "choice"}


def _resolve_scene_kind(node: dict) -> str:
    data = node.get("data") if isinstance(node.get("data"), dict) else {}
    raw_kind = str(data.get("kind") or "").strip().lower()
    if raw_kind in _VALID_NODE_TYPES:
        return raw_kind
    raw_type = str(node.get("type") or "").strip().lower()
    if raw_type in _VALID_NODE_TYPES:
        return raw_type
    return "dialogue"


def _resolve_scene_mood(node: dict) -> str:
    data = node.get("data") if isinstance(node.get("data"), dict) else {}
    mood = str(data.get("mood") or "").strip().lower()
    if not mood or mood in ("neutral", "none"):
        return "neutral"
    return mood


def build_story_preview(graph_data) -> dict:
    """Compute a compact (~1 KB) normalized topology preview from stored graph_data."""
    graph = graph_data if isinstance(graph_data, dict) else {}
    raw_nodes = graph.get("nodes") if isinstance(graph.get("nodes"), list) else []
    raw_edges = graph.get("edges") if isinstance(graph.get("edges"), list) else []

    scene_nodes = []
    reroute_ids = set()
    group_count = 0

    for node in raw_nodes:
        if not isinstance(node, dict):
            continue
        ntype = str(node.get("type") or "").strip()
        if ntype == "sceneGroup":
            group_count += 1
        elif ntype == "reroute":
            nid = node.get("id")
            if nid is not None:
                reroute_ids.add(str(nid))
        else:
            scene_nodes.append(node)

    # Track outgoing edges per node to handle branching fallback + reroute bridging
    outgoing_by_id: dict[str, list[dict]] = {}
    for edge in raw_edges:
        if not isinstance(edge, dict):
            continue
        src = edge.get("source")
        tgt = edge.get("target")
        if src is None or tgt is None:
            continue
        outgoing_by_id.setdefault(str(src), []).append(edge)

    node_types: Counter = Counter()
    mood_counts: Counter = Counter()
    choice_count = 0

    for node in scene_nodes:
        kind = _resolve_scene_kind(node)
        node_types[kind] += 1

        mood = _resolve_scene_mood(node)
        if mood != "neutral":
            mood_counts[mood] += 1

        data = node.get("data") if isinstance(node.get("data"), dict) else {}
        choices = data.get("choices") if isinstance(data.get("choices"), list) else []
        if len(choices) > 0:
            choice_count += len(choices)
        else:
            out_count = len(outgoing_by_id.get(str(node.get("id", "")), []))
            if out_count >= 2:
                choice_count += out_count

    dominant_mood = mood_counts.most_common(1)[0][0] if mood_counts else "neutral"
    scene_count = len(scene_nodes)

    if scene_count == 0:
        return {
            "scene_count": 0,
            "choice_count": 0,
            "group_count": group_count,
            "node_types": {},
            "dominant_mood": "neutral",
            "mini_nodes": [],
            "mini_edges": [],
        }

    # Evenly sample up to 36 scene nodes while preserving full story span
    if scene_count <= _PREVIEW_MAX_NODES:
        sampled = scene_nodes
    else:
        indices = sorted(
            {
                round(i * (scene_count - 1) / (_PREVIEW_MAX_NODES - 1))
                for i in range(_PREVIEW_MAX_NODES)
            }
        )
        sampled = [scene_nodes[i] for i in indices]

    coords = []
    for node in sampled:
        pos = node.get("position") if isinstance(node.get("position"), dict) else {}
        try:
            nx = float(pos.get("x", 0.0))
        except (TypeError, ValueError):
            nx = 0.0
        try:
            ny = float(pos.get("y", 0.0))
        except (TypeError, ValueError):
            ny = 0.0
        coords.append((nx, ny))

    mini_nodes = []
    mini_by_id = {}

    if len(sampled) == 1:
        node = sampled[0]
        nid = str(node.get("id", "0"))
        data = node.get("data") if isinstance(node.get("data"), dict) else {}
        choices = data.get("choices") if isinstance(data.get("choices"), list) else []
        has_choices = len(choices) > 0 or len(outgoing_by_id.get(nid, [])) >= 2
        item = {
            "id": nid,
            "x": 50.0,
            "y": 50.0,
            "type": _resolve_scene_kind(node),
            "mood": _resolve_scene_mood(node),
            "hasChoices": has_choices,
        }
        mini_nodes.append(item)
        mini_by_id[nid] = item
    else:
        xs = [c[0] for c in coords]
        ys = [c[1] for c in coords]
        min_x, max_x = min(xs), max(xs)
        min_y, max_y = min(ys), max(ys)
        span_x = max_x - min_x
        span_y = max_y - min_y

        # Preserve aspect ratio inside 280x116 safe bounds (x: 8..92%, y: 14..86%)
        inner_w = _PREVIEW_SVG_W * 0.84
        inner_h = _PREVIEW_SVG_H * 0.72
        eff_w = max(span_x, 420.0)
        eff_h = max(span_y, 180.0)
        scale = min(inner_w / eff_w, inner_h / eff_h)
        mid_x = (min_x + max_x) / 2.0
        mid_y = (min_y + max_y) / 2.0

        for idx, node in enumerate(sampled):
            nid = str(node.get("id", idx))
            nx, ny = coords[idx]
            if span_x == 0 and span_y == 0:
                px = (_PREVIEW_SVG_W / 2.0) + (idx - (len(sampled) - 1) / 2.0) * 56.0
                py = _PREVIEW_SVG_H / 2.0
            else:
                px = (_PREVIEW_SVG_W / 2.0) + (nx - mid_x) * scale
                py = (_PREVIEW_SVG_H / 2.0) + (ny - mid_y) * scale

            norm_x = round(max(8.0, min(92.0, (px / _PREVIEW_SVG_W) * 100.0)), 2)
            norm_y = round(max(14.0, min(86.0, (py / _PREVIEW_SVG_H) * 100.0)), 2)

            data = node.get("data") if isinstance(node.get("data"), dict) else {}
            choices = data.get("choices") if isinstance(data.get("choices"), list) else []
            has_choices = len(choices) > 0 or len(outgoing_by_id.get(nid, [])) >= 2

            item = {
                "id": nid,
                "x": norm_x,
                "y": norm_y,
                "type": _resolve_scene_kind(node),
                "mood": _resolve_scene_mood(node),
                "hasChoices": has_choices,
            }
            mini_nodes.append(item)
            mini_by_id[nid] = item

    # Resolve connecting edges (bridging through reroute elbows if needed), max 48
    mini_edges = []
    seen_pairs = set()

    def _edge_color(edge_obj: dict) -> str:
        edata = edge_obj.get("data") if isinstance(edge_obj.get("data"), dict) else {}
        color = str(edata.get("color") or "").strip()
        if color:
            return color
        style = edge_obj.get("style") if isinstance(edge_obj.get("style"), dict) else {}
        return str(style.get("stroke") or "").strip()

    for edge in raw_edges:
        if len(mini_edges) >= _PREVIEW_MAX_EDGES:
            break
        if not isinstance(edge, dict):
            continue
        src_id = str(edge.get("source") or "")
        tgt_id = str(edge.get("target") or "")
        if src_id not in mini_by_id:
            continue

        color = _edge_color(edge)
        # Follow through reroute elbow chains (bounded to avoid cycles)
        visited = {src_id}
        curr_tgt = tgt_id
        hops = 0
        while curr_tgt in reroute_ids and curr_tgt not in visited and hops < 8:
            visited.add(curr_tgt)
            next_edges = outgoing_by_id.get(curr_tgt, [])
            if not next_edges:
                curr_tgt = ""
                break
            if not color:
                color = _edge_color(next_edges[0])
            curr_tgt = str(next_edges[0].get("target") or "")
            hops += 1

        if curr_tgt not in mini_by_id or curr_tgt == src_id:
            continue

        pair_key = (src_id, curr_tgt, color)
        if pair_key in seen_pairs:
            continue
        seen_pairs.add(pair_key)

        s_node = mini_by_id[src_id]
        t_node = mini_by_id[curr_tgt]
        mini_edges.append(
            {
                "x1": s_node["x"],
                "y1": s_node["y"],
                "x2": t_node["x"],
                "y2": t_node["y"],
                "color": color,
            }
        )

    return {
        "scene_count": scene_count,
        "choice_count": choice_count,
        "group_count": group_count,
        "node_types": dict(node_types),
        "dominant_mood": dominant_mood,
        "mini_nodes": mini_nodes,
        "mini_edges": mini_edges,
    }


# 1. READ ALL: Get all projects owned by the logged-in user (with lightweight live graph preview)
@app.get("/projects")
def get_projects(user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, graph_data, updated_at FROM projects WHERE user_id = %s ORDER BY updated_at DESC;",
                (user_id,),
            )
            rows = cur.fetchall()
    return [
        {
            "id": r[0],
            "title": r[1],
            "updated_at": r[3],
            "preview": build_story_preview(deserialize_json(r[2])),
        }
        for r in rows
    ]


# 2. CREATE: Start a new story project
@app.post("/projects")
def create_project(data: ProjectPayload, user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO projects (user_id, title, graph_data)
                VALUES (%s, %s, %s)
                RETURNING id, title, graph_data, updated_at;
                """,
                (user_id, data.title, serialize_json(data.graph_data)),
            )
            r = cur.fetchone()
        conn.commit()
    graph = deserialize_json(r[2])
    return {
        "id": r[0],
        "title": r[1],
        "graph_data": graph,
        "updated_at": r[3],
        "preview": build_story_preview(graph),
    }


# 3. READ ONE: Load a specific story's full node graph
@app.get("/projects/{project_id}")
def get_project(project_id: int, user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, graph_data, updated_at FROM projects WHERE id = %s AND user_id = %s;",
                (project_id, user_id),
            )
            r = cur.fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"id": r[0], "title": r[1], "graph_data": deserialize_json(r[2]), "updated_at": r[3]}


# 4. UPDATE: Save changes to a story's title or node graph
@app.put("/projects/{project_id}")
def update_project(project_id: int, data: ProjectPayload, user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE projects
                SET title = %s, graph_data = %s, updated_at = CURRENT_TIMESTAMP
                WHERE id = %s AND user_id = %s
                RETURNING id, title, graph_data, updated_at;
                """,
                (data.title, serialize_json(data.graph_data), project_id, user_id),
            )
            r = cur.fetchone()
        conn.commit()
    if not r:
        raise HTTPException(status_code=404, detail="Project not found")
    graph = deserialize_json(r[2])
    return {
        "id": r[0],
        "title": r[1],
        "graph_data": graph,
        "updated_at": r[3],
        "preview": build_story_preview(graph),
    }


# 5. DELETE: Remove a project
@app.delete("/projects/{project_id}")
def delete_project(project_id: int, user_id: int = Depends(get_current_user_id)):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM projects WHERE id = %s AND user_id = %s RETURNING id;",
                (project_id, user_id),
            )
            r = cur.fetchone()
        conn.commit()
    if not r:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"deleted_id": r[0]}
