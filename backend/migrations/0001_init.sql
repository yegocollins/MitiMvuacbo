CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE org_content (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    slogan TEXT NOT NULL,
    hero_headline TEXT NOT NULL,
    hero_subheadline TEXT NOT NULL,
    about_story TEXT NOT NULL,
    vision TEXT NOT NULL,
    mission TEXT NOT NULL,
    founder_quote TEXT NOT NULL,
    giving_instructions TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    location TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    phase TEXT NOT NULL CHECK (phase IN ('past', 'ongoing', 'future')),
    region TEXT NOT NULL,
    summary TEXT NOT NULL,
    impact_metric TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    bio TEXT NOT NULL,
    photo_filename TEXT,
    sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    file_url TEXT NOT NULL,
    published_date DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    caption TEXT NOT NULL,
    file_path TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE donations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    donor_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    amount_kes BIGINT NOT NULL CHECK (amount_kes > 0),
    trees_sponsored INT NOT NULL DEFAULT 0,
    channel TEXT NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_name TEXT NOT NULL,
    email TEXT NOT NULL,
    inquiry_type TEXT NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO org_content (
    name, tagline, slogan, hero_headline, hero_subheadline,
    about_story, vision, mission, founder_quote,
    giving_instructions, phone, email, location
) VALUES (
    'Miti Mvua CBO',
    'Green and Growth',
    'Tupande Miti, Tulinde Miti',
    'Restoring Landscapes, Empowering Youth & Growing Tomorrow''s Forests.',
    'Since 2016, Miti Mvua CBO—founded by Laura Sang—has mobilized schools, youth-owned nurseries, communities, and partners across Nandi, Uasin Gishu, and the North Rift to plant and nurture over 50,000+ indigenous and fruit trees.',
    'Founded in 2016 by project management specialist and climate advocate Laura Sang alongside the Laura Sang Foundation (LS), Miti Mvua CBO unites school environmental clubs, youth nurseries, communities, and public agencies.',
    'Thriving forests, resilient water towers, and climate-conscious communities where every generation plants and protects trees.',
    'Mobilize schools, youth-owned nurseries, communities, and partners to plant, label, adopt, and monitor indigenous and fruit trees.',
    'Every tree we plant today is a gift to future generations. Schools provide an important space where we can create climate champions who will continue this work in the future.',
    'Sponsor seedlings (KES 30–50 per tree from youth nurseries), adopt a school drive, or contribute materials and field support.',
    '+254 700 000 000',
    'info@mitimvuacbo.org',
    'Nandi County, Uasin Gishu & North Rift, Kenya'
);

INSERT INTO projects (title, phase, region, summary, impact_metric, sort_order) VALUES
('School Greening & Adopt-a-Tree Program (2016–2025)', 'past', 'Nandi, Uasin Gishu & North Rift', 'Partnered with school environmental clubs and scouts (including Turbo Girls and regional schools), sourcing seedlings from youth nurseries, labelling trees in Scientific, English, and Vernacular names, and assigning student adoption.', '50,000+ Seedlings Planted', 1),
('Chepkiep / Kiptangus Forest & Nandi Escarpment Restoration', 'ongoing', 'Nandi Escarpment & Chepkiep', 'Community-led indigenous forest restoration with KFS, CFAs, Nandi Integrated Forum, KEBS, CPF, NITA, and KASNEB Foundation, plus Phase II short-rains expansion and 90%+ survival monitoring.', '74+ Hectares & 20,000+ Trees', 2),
('100-School Green Legacy & Spring Catchment Expansion', 'future', 'Nandi & Uasin Gishu Counties', 'Scaling Adopt-a-Tree and 3-language botanical labelling to 100 schools, protecting degraded natural springs and riverbanks, and hosting youth nursery and conservation sports events.', '100 Schools Target', 3);

INSERT INTO team_members (name, role_title, bio, photo_filename, sort_order) VALUES
('Laura Sang', 'Founder & Climate Action Advocate', 'Project management specialist and founder who launched the initiative in 2016, leading school greening, youth nursery empowerment, and forest restoration across the North Rift.', 'image_38fd34.jpg', 1);