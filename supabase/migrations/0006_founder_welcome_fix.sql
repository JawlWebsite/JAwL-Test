CREATE OR REPLACE FUNCTION public.guard_founder()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF OLD.role = 'founder' THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'founder membership is protected';
        END IF;

        IF (to_jsonb(NEW) - 'welcomed_at')
            IS DISTINCT FROM
           (to_jsonb(OLD) - 'welcomed_at') THEN
            RAISE EXCEPTION 'founder membership is protected';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$function$;