"""
Signing up and filling in a profile, for the browser checks here (they need the rooms server with
DEV_SHOW_CODES=1, which puts the emailed code in by itself). Signing up asks for a name, an age and
a gender (src/account/SignUpForm.tsx); a face, a city and the rest go in on /me afterwards.
"""

import re

ME = ".me-grid"  # 我的, signed in or not


def code_in(page, base, email, shot=None):
    """The sign-in page, as far as the code: then they're in (on 我的), or it asks who they are."""
    page.goto(base + "signin?next=/me")
    page.wait_for_selector("#si-email", timeout=15000)
    page.fill("#si-email", email)
    if shot:
        shot("signin-email")
    page.click(".signin button[type=submit]")
    page.wait_for_selector(".otp-input")
    page.wait_for_function("document.querySelector('.otp-input').value.length === 6")
    if shot:
        shot("signin-code")
    page.click(".signin button[type=submit]")
    page.wait_for_selector(f".signup, {ME}", timeout=15000)


def who(page, name, gender=0, shot=None):
    """The last step: `gender` counts along the choices (女, 男, 非二元, 不想说)."""
    if shot:
        shot("signup-empty")
    page.fill("#su-name", name)
    groups = page.locator(".signup .pf-genders")
    groups.nth(0).locator(".chip").nth(2).click()
    groups.nth(1).locator(".chip").nth(gender).click()
    page.click(".signup button[type=submit]")
    page.wait_for_selector(ME, timeout=15000)


def sign_up(page, base, email, name, gender=0, shot=None):
    code_in(page, base, email, shot)
    who(page, name, gender, shot)


def enter(page, base, email, name, gender=0):
    """Signed in, whether or not the account was there before."""
    code_in(page, base, email)
    if page.locator(".signup").count():
        who(page, name, gender)


def edit(page, base):
    """编辑资料, open on 我的."""
    page.goto(base + "me")
    page.get_by_role("button", name="编辑资料", exact=True).click(timeout=15000)
    page.wait_for_selector(".edit .fc-row")


def keep_toy(page, base):
    """The 公仔 waiting on 我的 for someone new: 就要它. It's their face from then on, at every table."""
    page.goto(base + "me")
    page.get_by_role("button", name="就要它", exact=True).click(timeout=60000)
    page.wait_for_selector(".hero-foot .tag-code", timeout=60000)


def open_table(page, base):
    """A table of one's own, from the bar's 入座. Its code."""
    page.goto(base)
    page.locator(".dock-join").click(timeout=15000)
    page.locator(".way.is-own").click(timeout=15000)
    page.locator(".join-open").click(timeout=15000)
    page.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}$"), timeout=15000)
    page.wait_for_selector(".lobby [data-seat]", timeout=15000)
    return page.url.split("/")[-1]


def sit_down(page, base, code, name=None):
    """At someone's table by its address: past the door, if it asks for a name."""
    page.goto(f"{base}t/{code}")
    page.wait_for_selector(".join-card, .lobby [data-seat]", timeout=15000)
    if page.locator(".join-card").count():
        if name:
            page.fill(".join-card input", name)
        page.click(".join-card button[type=submit]")
    page.wait_for_selector(".lobby [data-seat]", timeout=15000)


def seated(page, n):
    page.wait_for_function(f"document.querySelectorAll('.lobby button.rt-seat[data-seat], .lobby [data-seat]').length === {n}", timeout=10000)
