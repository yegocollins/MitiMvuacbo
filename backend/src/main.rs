use axum::{
    extract::{Multipart, Request, State},
    http::{HeaderMap, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post, put},
    Json, Router,
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use sqlx::{postgres::PgPoolOptions, PgPool};
use std::{net::SocketAddr, path::PathBuf, sync::Arc};
use tokio::fs;
use tower_http::{
    cors::CorsLayer,
    services::ServeDir,
    trace::TraceLayer,
};
use uuid::Uuid;

#[derive(Clone)]
struct AppState {
    db: PgPool,
    jwt_secret: String,
    upload_dir: PathBuf,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct Claims {
    sub: String,
    email: String,
    role: String,
    exp: usize,
}

#[derive(Deserialize)]
struct LoginRequest {
    email: String,
    password: String,
}

#[derive(Serialize)]
struct LoginResponse {
    token: String,
    email: String,
    role: String,
}

#[derive(sqlx::FromRow)]
struct AdminRow {
    id: Uuid,
    email: String,
    password_hash: String,
    role: String,
}

#[derive(Serialize, sqlx::FromRow)]
struct OrgContent {
    id: i16,
    name: String,
    tagline: String,
    slogan: String,
    hero_headline: String,
    hero_subheadline: String,
    about_story: String,
    vision: String,
    mission: String,
    founder_quote: String,
    giving_instructions: String,
    phone: String,
    email: String,
    location: String,
}

#[derive(Deserialize)]
struct UpdateOrgContent {
    name: String,
    tagline: String,
    slogan: String,
    hero_headline: String,
    hero_subheadline: String,
    about_story: String,
    vision: String,
    mission: String,
    founder_quote: String,
    giving_instructions: String,
    phone: String,
    email: String,
    location: String,
}

#[derive(Serialize, sqlx::FromRow)]
struct Project {
    id: Uuid,
    title: String,
    phase: String,
    region: String,
    summary: String,
    impact_metric: String,
    sort_order: i32,
}

#[derive(Deserialize)]
struct CreateProject {
    title: String,
    phase: String,
    region: String,
    summary: String,
    impact_metric: String,
    sort_order: Option<i32>,
}

#[derive(Serialize, sqlx::FromRow)]
struct TeamMember {
    id: Uuid,
    name: String,
    role_title: String,
    bio: String,
    photo_filename: Option<String>,
    sort_order: i32,
}

#[derive(Serialize, sqlx::FromRow)]
struct ReportItem {
    id: Uuid,
    title: String,
    category: String,
    summary: String,
    file_url: String,
}

#[derive(Serialize, sqlx::FromRow)]
struct PhotoItem {
    id: Uuid,
    filename: String,
    title: String,
    category: String,
    caption: String,
    file_path: String,
}

#[derive(Serialize)]
struct PublicOverview {
    org: OrgContent,
    projects: Vec<Project>,
    team: Vec<TeamMember>,
    reports: Vec<ReportItem>,
    photos: Vec<PhotoItem>,
}

#[derive(Deserialize)]
struct DonationInput {
    donor_name: String,
    email: Option<String>,
    phone: Option<String>,
    amount_kes: i64,
    trees_sponsored: i32,
    channel: String,
    note: Option<String>,
}

#[derive(Deserialize)]
struct NewsletterInput {
    email: String,
    name: Option<String>,
}

#[derive(Deserialize)]
struct InquiryInput {
    sender_name: String,
    email: String,
    inquiry_type: String,
    message: String,
}

#[derive(Deserialize)]
struct CreateReport {
    title: String,
    category: String,
    summary: String,
    file_url: String,
}

#[derive(Serialize, sqlx::FromRow)]
struct DonationRow {
    id: Uuid,
    donor_name: String,
    email: Option<String>,
    phone: Option<String>,
    amount_kes: i64,
    trees_sponsored: i32,
    channel: String,
    note: Option<String>,
}

#[derive(Serialize, sqlx::FromRow)]
struct SubscriberRow {
    id: Uuid,
    email: String,
    name: Option<String>,
}

#[derive(Serialize, sqlx::FromRow)]
struct InquiryRow {
    id: Uuid,
    sender_name: String,
    email: String,
    inquiry_type: String,
    message: String,
}

#[derive(Serialize)]
struct AdminSubmissions {
    donations: Vec<DonationRow>,
    subscribers: Vec<SubscriberRow>,
    inquiries: Vec<InquiryRow>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt().init();

    let db_url = std::env::var("DATABASE_URL")?;
    let jwt_secret = std::env::var("JWT_SECRET")?;

    let bind_addr: SocketAddr = if let Ok(port_str) = std::env::var("PORT") {
        let port: u16 = port_str.parse()?;
        SocketAddr::from(([0, 0, 0, 0], port))
    } else {
        std::env::var("BIND_ADDR")
            .unwrap_or_else(|_| "0.0.0.0:8080".to_string())
            .parse()?
    };

    let upload_dir = PathBuf::from(
        std::env::var("UPLOAD_DIR").unwrap_or_else(|_| "./uploads".to_string()),
    );

    fs::create_dir_all(&upload_dir).await?;

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&db_url)
        .await?;

    sqlx::migrate!("./migrations").run(&db).await?;

    let state = Arc::new(AppState {
        db,
        jwt_secret,
        upload_dir: upload_dir.clone(),
    });

    let admin_routes = Router::new()
        .route("/content", put(update_org_content))
        .route("/projects", post(create_project))
        .route("/reports", post(create_report))
        .route("/photos", post(upload_photo))
        .route("/submissions", get(list_submissions))
        .route_layer(middleware::from_fn_with_state(state.clone(), require_admin));

    let allowed_origins = [
        "https://mitimvuacbo.org",
        "https://www.mitimvuacbo.org",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    .into_iter()
    .filter_map(|origin| origin.parse::<HeaderValue>().ok())
    .collect::<Vec<_>>();

    let cors = CorsLayer::new()
        .allow_origin(allowed_origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers(tower_http::cors::Any);

    let app = Router::new()
        .route("/api/health", get(health_check))
        .route("/api/public/overview", get(public_overview))
        .route("/api/public/donations", post(submit_donation))
        .route("/api/public/newsletter", post(subscribe_newsletter))
        .route("/api/public/inquiries", post(submit_inquiry))
        .route("/api/auth/login", post(login))
        .nest("/api/admin", admin_routes)
        .nest_service("/uploads", ServeDir::new(&upload_dir))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(bind_addr).await?;
    tracing::info!("Miti Mvua API listening on http://{}", bind_addr);
    axum::serve(listener, app).await?;
    Ok(())
}

async fn health_check() -> impl IntoResponse {
    Json(serde_json::json!({ "status": "ok" }))
}

async fn require_admin(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    mut req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let auth_header = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|h| h.to_str().ok())
        .ok_or(StatusCode::UNAUTHORIZED)?;

    let token = auth_header
        .strip_prefix("Bearer ")
        .ok_or(StatusCode::UNAUTHORIZED)?;

    let token_data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(state.jwt_secret.as_bytes()),
        &Validation::default(),
    )
    .map_err(|_| StatusCode::UNAUTHORIZED)?;

    if token_data.claims.role != "admin" {
        return Err(StatusCode::FORBIDDEN);
    }

    req.extensions_mut().insert(token_data.claims);
    Ok(next.run(req).await)
}

async fn login(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, StatusCode> {
    use argon2::{Argon2, PasswordHash, PasswordVerifier};

    let admin_row = sqlx::query_as::<_, AdminRow>(
        r#"SELECT id, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER($1)"#,
    )
    .bind(&payload.email)
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::UNAUTHORIZED)?;

    let parsed_hash = PasswordHash::new(&admin_row.password_hash)
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Argon2::default()
        .verify_password(payload.password.as_bytes(), &parsed_hash)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;

    let exp = (time::OffsetDateTime::now_utc() + time::Duration::hours(24)).unix_timestamp() as usize;
    let claims = Claims {
        sub: admin_row.id.to_string(),
        email: admin_row.email.clone(),
        role: admin_row.role.clone(),
        exp,
    };

    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(state.jwt_secret.as_bytes()),
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(LoginResponse {
        token,
        email: admin_row.email,
        role: admin_row.role,
    }))
}

async fn public_overview(State(state): State<Arc<AppState>>) -> Result<Json<PublicOverview>, StatusCode> {
    let org = sqlx::query_as::<_, OrgContent>(
        r#"SELECT id, name, tagline, slogan, hero_headline, hero_subheadline,
                  about_story, vision, mission, founder_quote,
                  giving_instructions, phone, email, location
           FROM org_content WHERE id = 1"#,
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let projects = sqlx::query_as::<_, Project>(
        r#"SELECT id, title, phase, region, summary, impact_metric, sort_order
           FROM projects ORDER BY sort_order ASC, created_at DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let team = sqlx::query_as::<_, TeamMember>(
        r#"SELECT id, name, role_title, bio, photo_filename, sort_order
           FROM team_members ORDER BY sort_order ASC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let reports = sqlx::query_as::<_, ReportItem>(
        r#"SELECT id, title, category, summary, file_url
           FROM reports ORDER BY published_date DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let photos = sqlx::query_as::<_, PhotoItem>(
        r#"SELECT id, filename, title, category, caption, file_path
           FROM photos ORDER BY created_at DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(PublicOverview {
        org,
        projects,
        team,
        reports,
        photos,
    }))
}

async fn submit_donation(
    State(state): State<Arc<AppState>>,
    Json(input): Json<DonationInput>,
) -> Result<impl IntoResponse, StatusCode> {
    if input.donor_name.trim().is_empty() || input.amount_kes <= 0 {
        return Err(StatusCode::BAD_REQUEST);
    }

    let id = sqlx::query_scalar::<_, Uuid>(
        r#"INSERT INTO donations (donor_name, email, phone, amount_kes, trees_sponsored, channel, note)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id"#,
    )
    .bind(input.donor_name.trim())
    .bind(input.email)
    .bind(input.phone)
    .bind(input.amount_kes)
    .bind(input.trees_sponsored)
    .bind(input.channel)
    .bind(input.note)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({ "id": id, "status": "recorded" }))))
}

async fn subscribe_newsletter(
    State(state): State<Arc<AppState>>,
    Json(input): Json<NewsletterInput>,
) -> Result<impl IntoResponse, StatusCode> {
    if !input.email.contains('@') {
        return Err(StatusCode::BAD_REQUEST);
    }

    sqlx::query(
        r#"INSERT INTO newsletter_subscribers (email, name)
           VALUES (LOWER(TRIM($1)), $2)
           ON CONFLICT (email) DO NOTHING"#,
    )
    .bind(&input.email)
    .bind(&input.name)
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({ "status": "subscribed" }))))
}

async fn submit_inquiry(
    State(state): State<Arc<AppState>>,
    Json(input): Json<InquiryInput>,
) -> Result<impl IntoResponse, StatusCode> {
    if input.sender_name.trim().is_empty() || !input.email.contains('@') || input.message.trim().is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let id = sqlx::query_scalar::<_, Uuid>(
        r#"INSERT INTO inquiries (sender_name, email, inquiry_type, message)
           VALUES ($1, $2, $3, $4)
           RETURNING id"#,
    )
    .bind(input.sender_name.trim())
    .bind(input.email.trim())
    .bind(input.inquiry_type)
    .bind(input.message.trim())
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({ "id": id, "status": "received" }))))
}

async fn update_org_content(
    State(state): State<Arc<AppState>>,
    Json(input): Json<UpdateOrgContent>,
) -> Result<Json<OrgContent>, StatusCode> {
    let updated = sqlx::query_as::<_, OrgContent>(
        r#"UPDATE org_content
           SET name = $1, tagline = $2, slogan = $3, hero_headline = $4, hero_subheadline = $5,
               about_story = $6, vision = $7, mission = $8, founder_quote = $9,
               giving_instructions = $10, phone = $11, email = $12, location = $13,
               updated_at = NOW()
           WHERE id = 1
           RETURNING id, name, tagline, slogan, hero_headline, hero_subheadline,
                     about_story, vision, mission, founder_quote,
                     giving_instructions, phone, email, location"#,
    )
    .bind(input.name)
    .bind(input.tagline)
    .bind(input.slogan)
    .bind(input.hero_headline)
    .bind(input.hero_subheadline)
    .bind(input.about_story)
    .bind(input.vision)
    .bind(input.mission)
    .bind(input.founder_quote)
    .bind(input.giving_instructions)
    .bind(input.phone)
    .bind(input.email)
    .bind(input.location)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(updated))
}

async fn create_project(
    State(state): State<Arc<AppState>>,
    Json(input): Json<CreateProject>,
) -> Result<impl IntoResponse, StatusCode> {
    let project = sqlx::query_as::<_, Project>(
        r#"INSERT INTO projects (title, phase, region, summary, impact_metric, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, title, phase, region, summary, impact_metric, sort_order"#,
    )
    .bind(input.title)
    .bind(input.phase)
    .bind(input.region)
    .bind(input.summary)
    .bind(input.impact_metric)
    .bind(input.sort_order.unwrap_or(10))
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(project)))
}

async fn create_report(
    State(state): State<Arc<AppState>>,
    Json(input): Json<CreateReport>,
) -> Result<impl IntoResponse, StatusCode> {
    let report = sqlx::query_as::<_, ReportItem>(
        r#"INSERT INTO reports (title, category, summary, file_url)
           VALUES ($1, $2, $3, $4)
           RETURNING id, title, category, summary, file_url"#,
    )
    .bind(input.title)
    .bind(input.category)
    .bind(input.summary)
    .bind(input.file_url)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(report)))
}

async fn upload_photo(
    State(state): State<Arc<AppState>>,
    mut multipart: Multipart,
) -> Result<impl IntoResponse, StatusCode> {
    let mut title = String::from("Field Conservation Photo");
    let mut category = String::from("field");
    let mut caption = String::from("Miti Mvua CBO field activity");
    let mut saved_name: Option<(String, String)> = None;

    while let Some(field) = multipart.next_field().await.map_err(|_| StatusCode::BAD_REQUEST)? {
        let field_name = field.name().unwrap_or("").to_string();
        match field_name.as_str() {
            "title" => title = field.text().await.unwrap_or(title),
            "category" => category = field.text().await.unwrap_or(category),
            "caption" => caption = field.text().await.unwrap_or(caption),
            "file" => {
                let original = field.file_name().unwrap_or("upload.jpg").to_string();
                let safe_orig = original.replace(['/', '\\', ':'], "_");
                let disk_name = format!("{}_{}", Uuid::new_v4(), safe_orig);
                let data = field.bytes().await.map_err(|_| StatusCode::BAD_REQUEST)?;
                let dest = state.upload_dir.join(&disk_name);
                fs::write(&dest, &data)
                    .await
                    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
                saved_name = Some((safe_orig, disk_name));
            }
            _ => {}
        }
    }

    let (orig_filename, disk_name) = saved_name.ok_or(StatusCode::BAD_REQUEST)?;
    let public_path = format!("/uploads/{}", disk_name);

    let photo = sqlx::query_as::<_, PhotoItem>(
        r#"INSERT INTO photos (filename, title, category, caption, file_path)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, filename, title, category, caption, file_path"#,
    )
    .bind(orig_filename)
    .bind(title)
    .bind(category)
    .bind(caption)
    .bind(&public_path)
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok((StatusCode::CREATED, Json(photo)))
}

async fn list_submissions(State(state): State<Arc<AppState>>) -> Result<Json<AdminSubmissions>, StatusCode> {
    let donations = sqlx::query_as::<_, DonationRow>(
        r#"SELECT id, donor_name, email, phone, amount_kes, trees_sponsored, channel, note
           FROM donations ORDER BY created_at DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let subscribers = sqlx::query_as::<_, SubscriberRow>(
        r#"SELECT id, email, name FROM newsletter_subscribers ORDER BY created_at DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let inquiries = sqlx::query_as::<_, InquiryRow>(
        r#"SELECT id, sender_name, email, inquiry_type, message
           FROM inquiries ORDER BY created_at DESC"#,
    )
    .fetch_all(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(AdminSubmissions {
        donations,
        subscribers,
        inquiries,
    }))
}