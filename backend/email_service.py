import asyncio
import html
import json
import logging
import os
import urllib.error
import urllib.request
from typing import Any

from database import load_env

load_env()

logger = logging.getLogger("sceneplot.email")

BREVO_API_ENDPOINT = "https://api.brevo.com/v3/smtp/email"


def _get_email_config() -> dict[str, str]:
    return {
        "api_key": os.getenv("BREVO_API_KEY", "").strip(),
        "email_from": os.getenv("EMAIL_FROM", "no-reply@sceneplot.app").strip() or "no-reply@sceneplot.app",
        "email_from_name": os.getenv("EMAIL_FROM_NAME", "Sceneplot").strip() or "Sceneplot",
        "app_base_url": os.getenv("APP_BASE_URL", "http://localhost:5173").strip().rstrip("/") or "http://localhost:5173",
    }


def _post_brevo_sync(api_key: str, payload: dict[str, Any]) -> tuple[int, str]:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        BREVO_API_ENDPOINT,
        data=body,
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            status_code = getattr(resp, "status", 200)
            resp_text = resp.read().decode("utf-8", errors="replace")
            return status_code, resp_text
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Brevo API HTTP {exc.code}: {err_body}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Brevo API network error: {exc.reason}") from exc


async def _send_brevo_email(
    *,
    to_email: str,
    subject: str,
    html_content: str,
    text_content: str,
    dev_banner: str,
) -> bool:
    cfg = _get_email_config()
    if not cfg["api_key"]:
        logger.warning("%s", dev_banner)
        print(dev_banner, flush=True)
        return False

    payload = {
        "sender": {
            "name": cfg["email_from_name"],
            "email": cfg["email_from"],
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": text_content,
    }

    try:
        status_code, _ = await asyncio.to_thread(_post_brevo_sync, cfg["api_key"], payload)
        logger.info("Brevo email dispatched to %s (status=%s, subject=%r)", to_email, status_code, subject)
        return True
    except Exception as exc:
        logger.error("Failed to send Brevo email to %s: %s", to_email, exc)
        return False


def _render_reset_code_html(code: str, expires_minutes: int, app_base_url: str) -> str:
    safe_code = html.escape(code)
    safe_url = html.escape(app_base_url)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sceneplot Verification Code</title>
  <style>
    @media only screen and (max-width: 480px) {{
      .otp-code {{
        font-size: 24px !important;
        letter-spacing: 0.22em !important;
        padding-left: 0.22em !important;
      }}
      .email-card-body {{
        padding: 22px 18px !important;
      }}
      .email-outer {{
        padding: 16px 10px !important;
      }}
    }}
  </style>
</head>
<body style="margin:0;padding:0;background-color:#0B101C;font-family:'IBM Plex Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F6F3EC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-outer" style="background-color:#0B101C;padding:36px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#131C2E;border:1px solid rgba(246,243,236,0.12);border-radius:14px;overflow:hidden;box-shadow:0 20px 44px rgba(0,0,0,0.45);">
          <tr>
            <td style="padding:24px 28px 18px;border-bottom:1px solid rgba(246,243,236,0.08);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:600;letter-spacing:-0.02em;color:#F6F3EC;">
                    <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background-color:#F0B94B;margin-right:10px;vertical-align:middle;"></span>Sceneplot
                  </td>
                  <td align="right" style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#8B96AA;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">
                    Account Security
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="email-card-body" style="padding:28px 28px 30px;">
              <h1 style="margin:0 0 10px;font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-0.02em;color:#F6F3EC;">
                Password reset verification code
              </h1>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#C2CAD8;">
                Enter the 6-digit code below in Sceneplot to verify your identity and set a new password.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td align="center" style="background-color:#0D1422;border:1px solid rgba(240,185,75,0.42);border-radius:10px;padding:18px 12px;">
                    <span class="otp-code" style="display:inline-block;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.28em;padding-left:0.28em;line-height:1.2;color:#F0B94B;">{safe_code}</span>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#C2CAD8;">
                This verification code expires in <strong style="color:#F6F3EC;">{expires_minutes} minutes</strong> and can only be used once.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.55;color:#8B96AA;">
                If you did not request a password reset, you can safely ignore this email — your password and active sessions remain unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#0F1727;border-top:1px solid rgba(246,243,236,0.08);font-size:12px;color:#8B96AA;">
              <a href="{safe_url}" style="color:#F0B94B;text-decoration:none;font-weight:500;">Open Sceneplot</a>
              <span style="margin:0 8px;color:rgba(246,243,236,0.22);">·</span>
              <span>Interactive Narrative Studio</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _render_password_changed_html(app_base_url: str) -> str:
    safe_url = html.escape(app_base_url)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sceneplot Password Updated</title>
</head>
<body style="margin:0;padding:0;background-color:#0B101C;font-family:'IBM Plex Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F6F3EC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0B101C;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#131C2E;border:1px solid rgba(246,243,236,0.12);border-radius:14px;overflow:hidden;box-shadow:0 20px 44px rgba(0,0,0,0.45);">
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid rgba(246,243,236,0.08);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:600;letter-spacing:-0.02em;color:#F6F3EC;">
                    <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background-color:#4EA89B;margin-right:10px;vertical-align:middle;"></span>Sceneplot
                  </td>
                  <td align="right" style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#8B96AA;font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,monospace;">
                    Security Alert
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-0.02em;color:#F6F3EC;">
                Your Sceneplot password was changed
              </h1>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#C2CAD8;">
                This is a confirmation that the password for your Sceneplot account was just updated.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td style="background-color:#0D1422;border:1px solid rgba(78,168,155,0.38);border-radius:10px;padding:14px 16px;font-size:13px;line-height:1.5;color:#C2CAD8;">
                    For your protection, <strong style="color:#F6F3EC;">all previous sessions on other browsers and devices have been signed out automatically.</strong>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:13px;line-height:1.55;color:#8B96AA;">
                If you did not make this change, reset your password immediately at
                <a href="{safe_url}" style="color:#F0B94B;text-decoration:none;">{safe_url}</a>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#0F1727;border-top:1px solid rgba(246,243,236,0.08);font-size:12px;color:#8B96AA;">
              <a href="{safe_url}" style="color:#F0B94B;text-decoration:none;font-weight:500;">Sign in to Sceneplot</a>
              <span style="margin:0 8px;color:rgba(246,243,236,0.22);">·</span>
              <span>Interactive Narrative Studio</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


async def send_password_reset_code(to_email: str, code: str, expires_minutes: int = 10) -> bool:
    """Send a 6-digit password reset code via Brevo (or print clearly to console in dev mode)."""
    cfg = _get_email_config()
    subject = f"{code} is your Sceneplot password reset code"
    html_content = _render_reset_code_html(code, expires_minutes, cfg["app_base_url"])
    text_content = (
        f"Sceneplot Password Reset\n\n"
        f"Your 6-digit verification code is: {code}\n\n"
        f"This code expires in {expires_minutes} minutes and can only be used once.\n"
        f"If you did not request a password reset, you can safely ignore this email.\n\n"
        f"Sceneplot: {cfg['app_base_url']}\n"
    )
    dev_banner = (
        f"\n[SCENEPLOT DEV EMAIL — PASSWORD RESET]\n"
        f"  To:      {to_email}\n"
        f"  Code:    {code}\n"
        f"  Expires: {expires_minutes} minutes\n"
    )
    return await _send_brevo_email(
        to_email=to_email,
        subject=subject,
        html_content=html_content,
        text_content=text_content,
        dev_banner=dev_banner,
    )


async def send_password_changed_alert(to_email: str) -> bool:
    """Send a security alert confirming password change and session revocation."""
    cfg = _get_email_config()
    subject = "Your Sceneplot password was changed"
    html_content = _render_password_changed_html(cfg["app_base_url"])
    text_content = (
        f"Sceneplot Security Alert\n\n"
        f"Your Sceneplot password was just changed.\n"
        f"All other active sessions on every device have been signed out automatically.\n\n"
        f"If you did not make this change, reset your password immediately at:\n"
        f"{cfg['app_base_url']}\n"
    )
    dev_banner = (
        f"\n[SCENEPLOT DEV EMAIL — PASSWORD CHANGED ALERT]\n"
        f"  To:      {to_email}\n"
        f"  Message: Password updated; all prior sessions revoked.\n"
    )
    return await _send_brevo_email(
        to_email=to_email,
        subject=subject,
        html_content=html_content,
        text_content=text_content,
        dev_banner=dev_banner,
    )
