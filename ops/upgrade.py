"""Build the single SQL Editor transaction from the reviewed migration sources."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]


def body(source, start="begin;"):
    lines = source.strip().splitlines()
    while lines and lines[0].startswith("--"):
        lines.pop(0)
    if not lines or lines[0] != start or lines[-1] != "commit;":
        raise ValueError("Unexpected transaction boundaries")
    sql = "\n".join(lines[1:-1])
    if re.search(r"(?im)^\s*(?:commit|rollback|abort|begin\s*;|start transaction|end transaction)\b|^\\", sql):
        raise ValueError("Review nested transaction or client command")
    return sql


def bundle(files, fresh=False):
    paths = sorted(p for p in files if p.startswith("supabase/migrations/") and p.endswith(".sql"))
    if len(paths) < 7 or any(not Path(p).name.startswith(f"{n:04d}_") for n, p in enumerate(paths, 1)):
        raise ValueError("Unexpected migration sequence")
    def checks(name):
        return body(files[f"ops/{name}.sql"].decode(),
                    "begin transaction isolation level repeatable read read only;")

    parts = ["-- Verified 0006 source only. Run the entire file once.",
             "begin;", "set local lock_timeout='5s';",
             "lock table public.schema_migrations in exclusive mode;",
             checks("preflight_0006")]
    if fresh:
        parts = ["-- Empty isolated project only.", "begin;",
                 "do $$ begin if to_regclass('public.schema_migrations') is not null then raise exception 'Existing installation'; end if; end $$;",
                 # Same starting privileges as JAwL-Test, whatever the project's defaults.
                 *(f"alter default privileges in schema public revoke all on {kind} from anon,authenticated,service_role;"
                   for kind in ("tables", "sequences", "functions"))]
        for n, path in enumerate(paths[:6], 1):
            if n > 1:
                parts.append(f"""do $$ begin
 if (select array_agg(version order by version) from public.schema_migrations)
    is distinct from array(select generate_series(1,{n-1})) then raise exception 'Fresh install order error'; end if;
end $$;""")
            source = files[path].decode()
            # 0006 is a single function definition without transaction delimiters.
            parts.append(source if n == 6 else body(source))

    for n, path in enumerate(paths[6:], 7):
        expected = f"array(select generate_series(1,{n-1}))"
        if n == 7:
            expected += ",array[1,2,3,4,5]"
        parts.append(f"""-- STEP {n:04d}
do $$ begin
 if coalesce((select array_agg(version order by version) from public.schema_migrations),'{{}}')
    not in ({expected}) then raise exception 'Migration order error before {n:04d}'; end if;
end $$;
{body(files[path].decode())}""")
    parts.extend(["-- FINAL CHECK", checks("postflight"), "commit;"])
    return "\n".join(parts) + "\n"


if __name__ == "__main__":
    sources = [*ROOT.glob("supabase/migrations/*.sql"), *ROOT.glob("ops/*.sql")]
    print(bundle({p.relative_to(ROOT).as_posix(): p.read_bytes() for p in sources}, fresh=sys.argv[1:] == ["--fresh"]), end="")
