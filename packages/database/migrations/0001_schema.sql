BEGIN;
-- DataDeal's schema, squashed from the development migrations 0001-0044.
-- A database that already ran those (production) is adopted by migrate.mjs
-- without running this file. New changes go into new numbered files.

CREATE TABLE account (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp with time zone,
    "refreshTokenExpiresAt" timestamp with time zone,
    scope text,
    password text,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE alert_deliveries (
    user_id text NOT NULL,
    scan_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone
);

CREATE TABLE alerts (
    scan_id uuid NOT NULL,
    domain text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    document_count integer NOT NULL,
    score_before integer,
    score_after integer,
    CONSTRAINT alerts_document_count_check CHECK ((document_count >= 0)),
    CONSTRAINT alerts_score_change_check CHECK ((((score_before IS NULL) AND (score_after IS NULL) AND (document_count > 0)) OR ((score_before IS NOT NULL) AND (score_after IS NOT NULL) AND ((score_before >= 0) AND (score_before <= 100)) AND ((score_after >= 0) AND (score_after <= 100)) AND (score_before <> score_after))))
);

CREATE TABLE api_credit_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    kind text NOT NULL,
    delta integer NOT NULL,
    reference text NOT NULL,
    request_hash text,
    response jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    scan_id uuid,
    CONSTRAINT api_credit_entries_check CHECK ((((kind = 'purchase'::text) AND (delta > 0) AND (request_hash IS NULL) AND (response IS NULL) AND (scan_id IS NULL)) OR ((kind = 'usage'::text) AND (delta < 0) AND (request_hash IS NOT NULL) AND (response IS NOT NULL)) OR ((kind = 'scan_refund'::text) AND (delta > 0) AND (request_hash IS NULL) AND (response IS NULL) AND (scan_id IS NOT NULL)) OR ((kind = 'payment_refund'::text) AND (delta < 0) AND (request_hash IS NULL) AND (response IS NULL) AND (scan_id IS NULL)))),
    CONSTRAINT api_credit_entries_kind_check CHECK ((kind = ANY (ARRAY['purchase'::text, 'usage'::text, 'scan_refund'::text, 'payment_refund'::text]))),
    CONSTRAINT api_credit_entries_reference_check CHECK (((char_length(reference) >= 1) AND (char_length(reference) <= 160))),
    CONSTRAINT api_credit_entries_request_hash_check CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text))
);

CREATE TABLE api_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    label text NOT NULL,
    scope text DEFAULT 'reports:read'::text NOT NULL,
    token_hash text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    rotated_at timestamp with time zone,
    last_used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    request_minute bigint DEFAULT 0 NOT NULL,
    request_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT api_tokens_check CHECK (((token_hash IS NULL) = (revoked_at IS NOT NULL))),
    CONSTRAINT api_tokens_label_check CHECK (((char_length(TRIM(BOTH FROM label)) >= 1) AND (char_length(TRIM(BOTH FROM label)) <= 80))),
    CONSTRAINT api_tokens_request_count_check CHECK ((request_count >= 0)),
    CONSTRAINT api_tokens_scope_check CHECK ((scope = ANY (ARRAY['reports:read'::text, 'scans:request'::text]))),
    CONSTRAINT api_tokens_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);

CREATE TABLE billing_events (
    id text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE browser_scan_uploads (
    id uuid NOT NULL,
    domain text NOT NULL,
    user_id text NOT NULL,
    payload jsonb NOT NULL,
    facts jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    scan_id uuid
);

CREATE TABLE creem_api_operations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text,
    request_key text NOT NULL,
    request_hash text NOT NULL,
    customer_id text NOT NULL,
    account_id text NOT NULL,
    domain text NOT NULL,
    event_name text NOT NULL,
    amount integer NOT NULL,
    payload jsonb,
    result jsonb,
    transaction_id text,
    scan_id uuid,
    meter_requested_at timestamp with time zone,
    metered_at timestamp with time zone,
    refund_requested boolean DEFAULT false NOT NULL,
    refunded_at timestamp with time zone,
    retry_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    claim_until timestamp with time zone,
    meter_warning_codes text[],
    reversal_id text,
    CONSTRAINT creem_api_operations_amount_check CHECK ((amount > 0)),
    CONSTRAINT creem_api_operations_event_name_check CHECK ((event_name = ANY (ARRAY['datadeal_scan_requested'::text, 'datadeal_report_read'::text]))),
    CONSTRAINT creem_api_operations_request_hash_check CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT creem_api_operations_request_key_check CHECK (((char_length(request_key) >= 1) AND (char_length(request_key) <= 160)))
);

CREATE TABLE creem_credit_accounts (
    user_id text NOT NULL,
    customer_id text NOT NULL,
    account_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE creem_credit_checkout_requests (
    request_id uuid NOT NULL,
    order_id text NOT NULL,
    user_id text NOT NULL
);

CREATE TABLE creem_credit_purchases (
    order_id text NOT NULL,
    user_id text NOT NULL,
    credits integer NOT NULL,
    transaction_id text NOT NULL,
    reversal_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT creem_credit_purchases_credits_check CHECK ((credits > 0))
);

CREATE TABLE creem_sandbox_credit_products (
    product_id text NOT NULL,
    CONSTRAINT creem_sandbox_credit_products_product_id_check CHECK ((product_id <> ''::text))
);

CREATE TABLE domains (
    name text NOT NULL
);

CREATE TABLE point_api_operations (
    id uuid NOT NULL,
    user_id text NOT NULL,
    request_key text NOT NULL,
    request_hash text NOT NULL,
    domain text NOT NULL,
    kind text NOT NULL,
    points integer NOT NULL,
    response jsonb NOT NULL,
    scan_id uuid,
    refunded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT point_api_operations_check CHECK (((kind = 'scan'::text) OR ((scan_id IS NULL) AND (refunded_at IS NULL)))),
    CONSTRAINT point_api_operations_kind_check CHECK ((kind = ANY (ARRAY['report_read'::text, 'scan'::text]))),
    CONSTRAINT point_api_operations_points_check CHECK ((points > 0)),
    CONSTRAINT point_api_operations_request_hash_check CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT point_api_operations_request_key_check CHECK (((char_length(request_key) >= 1) AND (char_length(request_key) <= 160)))
);

CREATE TABLE point_pack_purchases (
    order_id text NOT NULL,
    user_id text,
    points integer NOT NULL,
    price_cents integer NOT NULL,
    request_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    refunded_at timestamp with time zone,
    refunded_points integer,
    CONSTRAINT point_pack_purchases_check CHECK (((refunded_at IS NULL) = (refunded_points IS NULL))),
    CONSTRAINT point_pack_purchases_order_id_check CHECK (((char_length(order_id) >= 1) AND (char_length(order_id) <= 100))),
    CONSTRAINT point_pack_purchases_points_check CHECK ((points > 0)),
    CONSTRAINT point_pack_purchases_price_cents_check CHECK ((price_cents > 0)),
    CONSTRAINT point_pack_purchases_refunded_points_check CHECK ((refunded_points >= 0))
);

CREATE TABLE privacy_profiles (
    user_id text NOT NULL,
    preference text NOT NULL,
    CONSTRAINT privacy_profiles_preference_check CHECK ((preference = ANY (ARRAY['standard'::text, 'data_minimization'::text])))
);

CREATE TABLE pro_checkout_requests (
    request_id uuid NOT NULL,
    user_id text NOT NULL,
    product_id text NOT NULL,
    mode text NOT NULL,
    checkout_id text NOT NULL,
    subscription_id text,
    customer_id text,
    order_id text,
    CONSTRAINT pro_checkout_requests_check CHECK (((subscription_id IS NULL) = (customer_id IS NULL))),
    CONSTRAINT pro_checkout_requests_check1 CHECK (((order_id IS NULL) OR (subscription_id IS NOT NULL))),
    CONSTRAINT pro_checkout_requests_mode_check CHECK ((mode = ANY (ARRAY['live'::text, 'test'::text])))
);

CREATE TABLE pro_queue_boosts (
    scan_id uuid NOT NULL,
    user_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "rateLimit" (
    id text NOT NULL,
    key text NOT NULL,
    count integer NOT NULL,
    "lastRequest" bigint NOT NULL
);

CREATE TABLE report_point_accounts (
    user_id text NOT NULL,
    balance integer DEFAULT 0 NOT NULL,
    CONSTRAINT report_point_accounts_balance_check CHECK ((balance >= 0))
);

CREATE TABLE report_point_ledger (
    id uuid NOT NULL,
    user_id text NOT NULL,
    delta integer NOT NULL,
    operation text NOT NULL,
    reference_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT report_point_ledger_delta_check CHECK ((delta <> 0))
);

CREATE TABLE report_point_refreshes (
    user_id text NOT NULL,
    request_id uuid NOT NULL,
    domain text NOT NULL,
    scan_id uuid NOT NULL,
    cost integer NOT NULL,
    CONSTRAINT report_point_refreshes_cost_check CHECK ((cost > 0))
);

CREATE TABLE report_reward_offers (
    id uuid NOT NULL,
    scan_id uuid,
    user_id text,
    browser_hash text NOT NULL,
    offer text NOT NULL,
    state text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    target integer,
    endpoint double precision,
    launched_at timestamp with time zone,
    continued_at timestamp with time zone,
    payout integer,
    CONSTRAINT report_reward_offer_scan CHECK (((scan_id IS NOT NULL) OR ((offer = 'flight'::text) AND (user_id IS NOT NULL)))),
    CONSTRAINT report_reward_offers_browser_hash_check CHECK ((browser_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT report_reward_offers_check CHECK (((offer = ANY (ARRAY['unlock'::text, 'choice'::text])) OR (user_id IS NOT NULL))),
    CONSTRAINT report_reward_offers_endpoint_check CHECK ((endpoint >= (1)::double precision)),
    CONSTRAINT report_reward_offers_offer_check CHECK ((offer = ANY (ARRAY['unlock'::text, 'points'::text, 'flight'::text, 'choice'::text]))),
    CONSTRAINT report_reward_offers_payout_check CHECK (((payout >= 0) AND (payout <= 1000))),
    CONSTRAINT report_reward_offers_state_check CHECK ((state = ANY (ARRAY['pending'::text, 'choose'::text, 'ready'::text, 'flying'::text, 'banked'::text, 'missed'::text, 'points'::text, 'unlocked'::text]))),
    CONSTRAINT report_reward_offers_target_check CHECK (((target >= 1) AND (target <= 1000)))
);

CREATE TABLE scan_analyses (
    scan_id uuid NOT NULL,
    input_hash text NOT NULL,
    result jsonb NOT NULL
);

CREATE TABLE scan_artifacts (
    scan_id uuid NOT NULL,
    version smallint NOT NULL,
    content text NOT NULL,
    sha256 text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL,
    CONSTRAINT scan_artifacts_content_check CHECK (((octet_length(content) >= 1) AND (octet_length(content) <= 65536))),
    CONSTRAINT scan_artifacts_sha256_check CHECK ((sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT scan_artifacts_version_check CHECK ((version > 0))
);

CREATE TABLE scan_jobs (
    scan_id uuid NOT NULL,
    lease_until timestamp with time zone,
    owner uuid,
    attempts integer DEFAULT 0 NOT NULL,
    priority boolean DEFAULT false NOT NULL,
    stages text[] DEFAULT '{}'::text[] NOT NULL,
    upload_id uuid,
    boosted boolean DEFAULT false NOT NULL
);

CREATE TABLE scan_request_limits (
    bucket text NOT NULL,
    hour timestamp with time zone NOT NULL,
    hits integer NOT NULL,
    CONSTRAINT scan_request_limits_hits_check CHECK ((hits > 0))
);

CREATE TABLE scan_reward_grants (
    id bigint NOT NULL,
    scan_id uuid NOT NULL,
    user_id text,
    holder_hash text,
    expires_at timestamp with time zone,
    account_claim_available boolean DEFAULT false NOT NULL,
    CONSTRAINT account_claim_requires_guest CHECK (((NOT account_claim_available) OR (holder_hash IS NOT NULL))),
    CONSTRAINT scan_reward_grants_check CHECK ((((user_id IS NOT NULL) AND (holder_hash IS NULL) AND (expires_at IS NULL)) OR ((user_id IS NULL) AND (holder_hash IS NOT NULL) AND (expires_at IS NOT NULL)))),
    CONSTRAINT scan_reward_grants_holder_hash_check CHECK ((holder_hash ~ '^[0-9a-f]{64}$'::text))
);

ALTER TABLE scan_reward_grants ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME scan_reward_grants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE scan_reward_receipts (
    provider text NOT NULL,
    receipt_hash text NOT NULL,
    CONSTRAINT scan_reward_receipts_provider_check CHECK ((provider = ANY (ARRAY['google_ad_manager'::text, 'local_sample'::text]))),
    CONSTRAINT scan_reward_receipts_receipt_hash_check CHECK ((receipt_hash ~ '^[0-9a-f]{64}$'::text))
);

CREATE TABLE scans (
    id uuid NOT NULL,
    domain text NOT NULL,
    state text NOT NULL,
    requested_at timestamp with time zone DEFAULT now() NOT NULL,
    report jsonb,
    failure text,
    CONSTRAINT scans_failure_check CHECK ((failure = 'blocked'::text))
);

CREATE TABLE session (
    id text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL
);

CREATE TABLE site_monitors (
    user_id text NOT NULL,
    domain text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    schedule jsonb DEFAULT '{"days": 1, "kind": "days"}'::jsonb NOT NULL,
    next_check_at timestamp with time zone DEFAULT now() NOT NULL,
    charged_at timestamp with time zone
);

CREATE TABLE subscriptions (
    id text NOT NULL,
    user_id text NOT NULL,
    customer_id text NOT NULL,
    product_id text NOT NULL,
    status text NOT NULL,
    access_until timestamp with time zone NOT NULL,
    event_time bigint NOT NULL
);

CREATE TABLE "user" (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean DEFAULT false NOT NULL,
    image text,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
    billing_closing boolean DEFAULT false NOT NULL
);

CREATE TABLE verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE watch_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    domain text NOT NULL,
    kind text NOT NULL,
    schedule jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT watch_events_kind_check CHECK ((kind = 'stopped_insufficient'::text))
);

CREATE TABLE watchlists (
    user_id text NOT NULL,
    domain text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    document_alerts boolean DEFAULT true NOT NULL
);

ALTER TABLE ONLY account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);

ALTER TABLE ONLY alert_deliveries
    ADD CONSTRAINT alert_deliveries_pkey PRIMARY KEY (user_id, scan_id);

ALTER TABLE ONLY alerts
    ADD CONSTRAINT alerts_pkey PRIMARY KEY (scan_id);

ALTER TABLE ONLY api_credit_entries
    ADD CONSTRAINT api_credit_entries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY api_credit_entries
    ADD CONSTRAINT api_credit_entries_user_id_kind_reference_key UNIQUE (user_id, kind, reference);

ALTER TABLE ONLY api_tokens
    ADD CONSTRAINT api_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY api_tokens
    ADD CONSTRAINT api_tokens_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY billing_events
    ADD CONSTRAINT billing_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY browser_scan_uploads
    ADD CONSTRAINT browser_scan_uploads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_reversal_id_key UNIQUE (reversal_id);

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_scan_id_key UNIQUE (scan_id);

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_transaction_id_key UNIQUE (transaction_id);

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_user_id_request_key_key UNIQUE (user_id, request_key);

ALTER TABLE ONLY creem_credit_accounts
    ADD CONSTRAINT creem_credit_accounts_account_id_key UNIQUE (account_id);

ALTER TABLE ONLY creem_credit_accounts
    ADD CONSTRAINT creem_credit_accounts_customer_id_key UNIQUE (customer_id);

ALTER TABLE ONLY creem_credit_accounts
    ADD CONSTRAINT creem_credit_accounts_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY creem_credit_checkout_requests
    ADD CONSTRAINT creem_credit_checkout_requests_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY creem_credit_checkout_requests
    ADD CONSTRAINT creem_credit_checkout_requests_pkey PRIMARY KEY (request_id);

ALTER TABLE ONLY creem_credit_purchases
    ADD CONSTRAINT creem_credit_purchases_pkey PRIMARY KEY (order_id);

ALTER TABLE ONLY creem_credit_purchases
    ADD CONSTRAINT creem_credit_purchases_reversal_id_key UNIQUE (reversal_id);

ALTER TABLE ONLY creem_credit_purchases
    ADD CONSTRAINT creem_credit_purchases_transaction_id_key UNIQUE (transaction_id);

ALTER TABLE ONLY creem_sandbox_credit_products
    ADD CONSTRAINT creem_sandbox_credit_products_pkey PRIMARY KEY (product_id);

ALTER TABLE ONLY domains
    ADD CONSTRAINT domains_pkey PRIMARY KEY (name);

ALTER TABLE ONLY point_api_operations
    ADD CONSTRAINT point_api_operations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY point_api_operations
    ADD CONSTRAINT point_api_operations_scan_id_key UNIQUE (scan_id);

ALTER TABLE ONLY point_api_operations
    ADD CONSTRAINT point_api_operations_user_id_request_key_key UNIQUE (user_id, request_key);

ALTER TABLE ONLY point_pack_purchases
    ADD CONSTRAINT point_pack_purchases_pkey PRIMARY KEY (order_id);

ALTER TABLE ONLY point_pack_purchases
    ADD CONSTRAINT point_pack_purchases_request_id_key UNIQUE (request_id);

ALTER TABLE ONLY privacy_profiles
    ADD CONSTRAINT privacy_profiles_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY pro_checkout_requests
    ADD CONSTRAINT pro_checkout_requests_checkout_id_key UNIQUE (checkout_id);

ALTER TABLE ONLY pro_checkout_requests
    ADD CONSTRAINT pro_checkout_requests_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY pro_checkout_requests
    ADD CONSTRAINT pro_checkout_requests_pkey PRIMARY KEY (request_id);

ALTER TABLE ONLY pro_checkout_requests
    ADD CONSTRAINT pro_checkout_requests_subscription_id_key UNIQUE (subscription_id);

ALTER TABLE ONLY pro_queue_boosts
    ADD CONSTRAINT pro_queue_boosts_pkey PRIMARY KEY (scan_id);

ALTER TABLE ONLY "rateLimit"
    ADD CONSTRAINT "rateLimit_key_key" UNIQUE (key);

ALTER TABLE ONLY "rateLimit"
    ADD CONSTRAINT "rateLimit_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY report_point_accounts
    ADD CONSTRAINT report_point_accounts_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY report_point_ledger
    ADD CONSTRAINT report_point_ledger_operation_reference_id_key UNIQUE (operation, reference_id);

ALTER TABLE ONLY report_point_ledger
    ADD CONSTRAINT report_point_ledger_pkey PRIMARY KEY (id);

ALTER TABLE ONLY report_point_refreshes
    ADD CONSTRAINT report_point_refreshes_pkey PRIMARY KEY (user_id, request_id);

ALTER TABLE ONLY report_point_refreshes
    ADD CONSTRAINT report_point_refreshes_scan_id_key UNIQUE (scan_id);

ALTER TABLE ONLY report_reward_offers
    ADD CONSTRAINT report_reward_offers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY scan_analyses
    ADD CONSTRAINT scan_analyses_pkey PRIMARY KEY (scan_id);

ALTER TABLE ONLY scan_artifacts
    ADD CONSTRAINT scan_artifacts_pkey PRIMARY KEY (scan_id, version);

ALTER TABLE ONLY scan_jobs
    ADD CONSTRAINT scan_jobs_pkey PRIMARY KEY (scan_id);

ALTER TABLE ONLY scan_request_limits
    ADD CONSTRAINT scan_request_limits_pkey PRIMARY KEY (bucket);

ALTER TABLE ONLY scan_reward_grants
    ADD CONSTRAINT scan_reward_grants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY scan_reward_grants
    ADD CONSTRAINT scan_reward_grants_scan_id_holder_hash_key UNIQUE (scan_id, holder_hash);

ALTER TABLE ONLY scan_reward_grants
    ADD CONSTRAINT scan_reward_grants_scan_id_user_id_key UNIQUE (scan_id, user_id);

ALTER TABLE ONLY scan_reward_receipts
    ADD CONSTRAINT scan_reward_receipts_pkey PRIMARY KEY (provider, receipt_hash);

ALTER TABLE ONLY scans
    ADD CONSTRAINT scans_pkey PRIMARY KEY (id);

ALTER TABLE ONLY session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);

ALTER TABLE ONLY session
    ADD CONSTRAINT session_token_key UNIQUE (token);

ALTER TABLE ONLY site_monitors
    ADD CONSTRAINT site_monitors_pkey PRIMARY KEY (user_id, domain);

ALTER TABLE ONLY subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY "user"
    ADD CONSTRAINT user_email_key UNIQUE (email);

ALTER TABLE ONLY "user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);

ALTER TABLE ONLY verification
    ADD CONSTRAINT verification_identifier_key UNIQUE (identifier);

ALTER TABLE ONLY verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);

ALTER TABLE ONLY watch_events
    ADD CONSTRAINT watch_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY watchlists
    ADD CONSTRAINT watchlists_pkey PRIMARY KEY (user_id, domain);

CREATE INDEX account_user_id ON account USING btree ("userId");

CREATE INDEX alerts_domain_date ON alerts USING btree (domain, created_at DESC);

CREATE INDEX api_credit_account_activity ON api_credit_entries USING btree (user_id, created_at DESC, id DESC);

CREATE UNIQUE INDEX api_credit_purchase_reference ON api_credit_entries USING btree (reference) WHERE (kind = 'purchase'::text);

CREATE UNIQUE INDEX api_credit_scan_entry ON api_credit_entries USING btree (scan_id, kind) WHERE (scan_id IS NOT NULL);

CREATE INDEX api_tokens_owner_created ON api_tokens USING btree (user_id, created_at DESC, id);

CREATE INDEX auth_rate_limit_last_request ON "rateLimit" USING btree ("lastRequest");

CREATE INDEX browser_scan_uploads_domain ON browser_scan_uploads USING btree (domain, created_at);

CREATE INDEX creem_api_operation_history ON creem_api_operations USING btree (user_id, created_at DESC, id) WHERE (transaction_id IS NOT NULL);

CREATE INDEX creem_api_operations_pending ON creem_api_operations USING btree (retry_at) WHERE ((result IS NULL) OR ((meter_requested_at IS NOT NULL) AND (metered_at IS NULL)) OR (refund_requested AND (refunded_at IS NULL)));

CREATE INDEX creem_api_unserved_reads ON creem_api_operations USING btree (claim_until) WHERE (claim_until IS NOT NULL);

CREATE INDEX creem_credit_purchase_account ON creem_credit_purchases USING btree (user_id, created_at DESC);

CREATE INDEX point_api_operation_account ON point_api_operations USING btree (user_id, created_at DESC, id DESC);

CREATE INDEX point_pack_purchase_account ON point_pack_purchases USING btree (user_id, created_at DESC);

CREATE INDEX pro_queue_boosts_user ON pro_queue_boosts USING btree (user_id, created_at);

CREATE INDEX report_point_activity ON report_point_ledger USING btree (user_id, created_at DESC);

CREATE INDEX report_reward_account ON report_reward_offers USING btree (user_id, created_at DESC);

CREATE INDEX scan_analyses_input_hash ON scan_analyses USING btree (input_hash);

CREATE INDEX scan_artifacts_expiry ON scan_artifacts USING btree (expires_at);

CREATE INDEX scan_request_limits_hour ON scan_request_limits USING btree (hour);

CREATE INDEX scan_reward_grants_expiry ON scan_reward_grants USING btree (expires_at) WHERE (expires_at IS NOT NULL);

CREATE INDEX scan_reward_grants_user ON scan_reward_grants USING btree (user_id) WHERE (user_id IS NOT NULL);

CREATE INDEX scans_domain_date ON scans USING btree (domain, requested_at);

CREATE INDEX session_expires_at ON session USING btree ("expiresAt");

CREATE INDEX session_user_id ON session USING btree ("userId");

CREATE INDEX site_monitors_domain ON site_monitors USING btree (domain);

CREATE INDEX site_monitors_due ON site_monitors USING btree (next_check_at);

CREATE INDEX subscriptions_user_access ON subscriptions USING btree (user_id, access_until);

CREATE INDEX verification_expires_at ON verification USING btree ("expiresAt");

CREATE INDEX watch_events_account ON watch_events USING btree (user_id, created_at DESC);

CREATE INDEX watchlists_monitoring_domain ON watchlists USING btree (domain, user_id) WHERE document_alerts;

ALTER TABLE ONLY account
    ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY alert_deliveries
    ADD CONSTRAINT alert_deliveries_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY alert_deliveries
    ADD CONSTRAINT alert_deliveries_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY alerts
    ADD CONSTRAINT alerts_domain_fkey FOREIGN KEY (domain) REFERENCES domains(name);

ALTER TABLE ONLY alerts
    ADD CONSTRAINT alerts_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY api_credit_entries
    ADD CONSTRAINT api_credit_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY api_tokens
    ADD CONSTRAINT api_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY browser_scan_uploads
    ADD CONSTRAINT browser_scan_uploads_domain_fkey FOREIGN KEY (domain) REFERENCES domains(name);

ALTER TABLE ONLY browser_scan_uploads
    ADD CONSTRAINT browser_scan_uploads_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE SET NULL;

ALTER TABLE ONLY browser_scan_uploads
    ADD CONSTRAINT browser_scan_uploads_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE SET NULL;

ALTER TABLE ONLY creem_api_operations
    ADD CONSTRAINT creem_api_operations_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE SET NULL;

ALTER TABLE ONLY creem_credit_accounts
    ADD CONSTRAINT creem_credit_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY creem_credit_checkout_requests
    ADD CONSTRAINT creem_credit_checkout_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY creem_credit_purchases
    ADD CONSTRAINT creem_credit_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES creem_credit_accounts(user_id) ON DELETE CASCADE;

ALTER TABLE ONLY point_api_operations
    ADD CONSTRAINT point_api_operations_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE SET NULL;

ALTER TABLE ONLY point_api_operations
    ADD CONSTRAINT point_api_operations_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY point_pack_purchases
    ADD CONSTRAINT point_pack_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE SET NULL;

ALTER TABLE ONLY privacy_profiles
    ADD CONSTRAINT privacy_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY pro_checkout_requests
    ADD CONSTRAINT pro_checkout_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY pro_queue_boosts
    ADD CONSTRAINT pro_queue_boosts_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY report_point_accounts
    ADD CONSTRAINT report_point_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY report_point_ledger
    ADD CONSTRAINT report_point_ledger_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY report_point_refreshes
    ADD CONSTRAINT report_point_refreshes_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY report_reward_offers
    ADD CONSTRAINT report_reward_offers_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY report_reward_offers
    ADD CONSTRAINT report_reward_offers_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY scan_analyses
    ADD CONSTRAINT scan_analyses_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY scan_artifacts
    ADD CONSTRAINT scan_artifacts_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY scan_jobs
    ADD CONSTRAINT scan_jobs_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY scan_jobs
    ADD CONSTRAINT scan_jobs_upload_id_fkey FOREIGN KEY (upload_id) REFERENCES browser_scan_uploads(id);

ALTER TABLE ONLY scan_reward_grants
    ADD CONSTRAINT scan_reward_grants_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE;

ALTER TABLE ONLY scan_reward_grants
    ADD CONSTRAINT scan_reward_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY scans
    ADD CONSTRAINT scans_domain_fkey FOREIGN KEY (domain) REFERENCES domains(name);

ALTER TABLE ONLY session
    ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY site_monitors
    ADD CONSTRAINT site_monitors_domain_fkey FOREIGN KEY (domain) REFERENCES domains(name) ON DELETE CASCADE;

ALTER TABLE ONLY site_monitors
    ADD CONSTRAINT site_monitors_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY watch_events
    ADD CONSTRAINT watch_events_domain_fkey FOREIGN KEY (domain) REFERENCES domains(name) ON DELETE CASCADE;

ALTER TABLE ONLY watch_events
    ADD CONSTRAINT watch_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY watchlists
    ADD CONSTRAINT watchlists_user_id_fkey FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE CASCADE;

COMMIT;
