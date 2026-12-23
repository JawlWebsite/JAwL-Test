import { serve } from "../../../supabase/functions/register/serve.ts";
import { assist } from "./handler.js";
serve(assist);
