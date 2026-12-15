"""Runs supabase.sql on a throwaway local Postgres and checks the access rules
on owned cards as two users and a signed-out visitor would hit them.

Run: uv run --python 3.12 --with pgserver --with "psycopg[binary]" python -I test/test_sql.py
(pgserver bundles Postgres binaries; nothing is installed system-wide.)
Supabase's auth.uid() and the anon/authenticated roles are stubbed the way
Supabase defines them: auth.uid() reads the request's JWT subject.
"""
import pathlib
import tempfile
import uuid

import pgserver
import psycopg

ROOT = pathlib.Path(__file__).resolve().parent.parent
A, B = (str(uuid.uuid4()) for _ in range(2))
results = []


def ok(name, cond):
    results.append(("PASS " if cond else "FAIL ") + name)


def as_user(conn, uid, sql, params=(), fetch=True):
    """One statement as a signed-in user, the way PostgREST runs it."""
    with conn.transaction():
        conn.execute("set local role authenticated")
        conn.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid,))
        cur = conn.execute(sql, params)
        return cur.fetchall() if fetch and cur.description else cur.rowcount


def refused(conn, uid, sql, params=(), contains=""):
    try:
        as_user(conn, uid, sql, params)
    except psycopg.Error as e:
        return contains.lower() in str(e).lower()
    return False


def count(conn, uid, card, owner):
    rows = as_user(conn, uid, "select n from owned where user_id = %s and card_id = %s", (owner, card))
    return rows[0][0] if rows else None




with tempfile.TemporaryDirectory() as tmp:
    srv = pgserver.get_server(tmp, cleanup_mode="stop")
    with psycopg.connect(srv.get_uri(), autocommit=True) as conn:
        conn.execute("""
            create schema auth;
            create table auth.users (id uuid primary key);
            create function auth.uid() returns uuid language sql stable as
              $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
            create role anon nologin; create role authenticated nologin;
            grant usage on schema public, auth to anon, authenticated;
        """)
        conn.execute((ROOT / "supabase.sql").read_text())
        for u in (A, B):
            conn.execute("insert into auth.users values (%s)", (u,))

        as_user(conn, A, "insert into owned (card_id, n) values ('30th-001', 2)")
        ok("a user saves and reads their own count", count(conn, A, "30th-001", A) == 2)
        ok("a user can't see another's counts", count(conn, B, "30th-001", A) is None)
        ok("a user can't write another's counts",
           refused(conn, B, "insert into owned (user_id, card_id, n) values (%s, '30th-002', 1)", (A,), "row-level security"))
        ok("counts above 999 are refused", refused(conn, A, "update owned set n = 1000 where card_id = '30th-001'", contains="check"))
        ok("the anon role reads nothing", refused(conn, None, "set local role anon; select * from owned", contains="permission denied"))
        ok("there is no decks table", conn.execute("select to_regclass('public.decks')").fetchone()[0] is None)
    srv.cleanup()

print("\n".join(results))
raise SystemExit(any(r.startswith("FAIL") for r in results))
