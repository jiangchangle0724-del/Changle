"""
Signing up and filling in a profile, for the browser checks here (they need the rooms server with
DEV_SHOW_CODES=1, which puts the emailed code in by itself). Signing up asks for a name, an age and
a gender (src/account/SignUpForm.tsx); a face, a city and the rest go in on /me afterwards.
"""
import random


def code_in(page, base, email, shot=None):
    """我的, the sheet, as far as the code: then they're in, or it asks who they are."""
    page.goto(base + "me")
    page.wait_for_selector(".me-out", timeout=15000)
    if shot:
        shot("me-out")
    page.click(".me-out .btn")
    page.wait_for_selector("#si-email")
    page.fill("#si-email", email)
    if shot:
        shot("signin-email")
    page.click(".signin button[type=submit]")
    page.wait_for_selector(".otp-input")
    page.wait_for_function("document.querySelector('.otp-input').value.length === 6")
    if shot:
        shot("signin-code")
    page.click(".signin button[type=submit]")
    page.wait_for_selector(".signup, .me-head .me-tags", timeout=10000)


def who(page, name, gender=0, shot=None):
    """The last step: `gender` counts along the choices (女, 男, 非二元, 不想说)."""
    if shot:
        shot("signup-empty")
    page.fill("#su-name", name)
    groups = page.locator(".signup .pf-genders")
    groups.nth(0).locator(".chip").nth(2).click()
    groups.nth(1).locator(".chip").nth(gender).click()
    page.click(".signup button[type=submit]")
    page.wait_for_selector(".me-head .me-tags", timeout=10000)


def sign_up(page, base, email, name, gender=0, shot=None):
    code_in(page, base, email, shot)
    who(page, name, gender, shot)


def fill_in(page, base, city="Vancouver", bio="周末组局。", pic=None, draw=None):
    """编辑资料, on /me. `pic`: a photo for the face; `draw`: does the avatar maker, once it's open."""
    page.goto(base + "me")
    page.wait_for_selector(".me-head", timeout=10000)
    page.click(".home-head-right .icon-btn")
    page.wait_for_selector(".profile-form .pf-kind")
    if pic:
        page.set_input_files(".profile-form input[type=file]", files=[{"name": "me.png", "mimeType": "image/png", "buffer": pic}])
        page.wait_for_selector(".pf-photo img", timeout=8000)
    if draw:
        page.click(".pf-kind button >> nth=0")
        draw()
        page.wait_for_selector(".pf-photo img.avatar", timeout=8000)
    page.fill("#pf-phone", "+1 604 555 01" + str(random.randint(10, 99)))
    page.fill("#pf-city", city)
    page.fill("#pf-bio", bio)
    page.click(".profile-form button[type=submit]")
    page.wait_for_selector(".profile-form", state="detached", timeout=10000)


def online_sheet(page, base, game="rogue-thirteen"):
    """The game's card, then 每人用自己的手机: the sheet that opens a table is up when this returns."""
    page.goto(base + "g/" + game)
    page.locator(".mode-btn").filter(has_text="自己的手机").or_(page.locator(".mode-btn").filter(has_text="their own phone")).first.click(timeout=15000)
    page.wait_for_selector("#online-name")
