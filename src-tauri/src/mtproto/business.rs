use crate::models::{
    BusinessChatLink, BusinessIntro, BusinessLocation, BusinessProfile, BusinessWorkHours,
    BusinessWorkHoursItem,
};
use crate::mtproto::client_pool::MtprotoPool;
use grammers_tl_types as tl;

fn extract_link_slug(link: &str) -> String {
    link.trim_end_matches('/')
        .rsplit('/')
        .next()
        .unwrap_or("")
        .to_string()
}

pub async fn get_business_profile(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<BusinessProfile, String> {
    let client = pool.get_connected_client(account_id)?;
    let full_res = client
        .invoke(&tl::functions::users::GetFullUser {
            id: tl::enums::InputUser::UserSelf,
        })
        .await
        .map_err(|e| format!("users.getFullUser failed: {e}"))?;

    let tl::enums::users::UserFull::Full(uf) = full_res;
    let tl::enums::UserFull::Full(full) = uf.full_user;

    let intro = full.business_intro.map(|tl::enums::BusinessIntro::Intro(i)| BusinessIntro {
        title: i.title,
        description: i.description,
    });

    let location = full
        .business_location
        .map(|tl::enums::BusinessLocation::Location(loc)| {
            let (lat, long) = match loc.geo_point {
                Some(tl::enums::GeoPoint::Point(pt)) => (Some(pt.lat), Some(pt.long)),
                _ => (None, None),
            };
            BusinessLocation {
                address: loc.address,
                lat,
                long,
            }
        });

    let work_hours = full
        .business_work_hours
        .map(|tl::enums::BusinessWorkHours::Hours(wh)| BusinessWorkHours {
            timezone_id: wh.timezone_id,
            open_now: Some(wh.open_now),
            weekly_open: wh
                .weekly_open
                .into_iter()
                .map(|tl::enums::BusinessWeeklyOpen::Open(w)| BusinessWorkHoursItem {
                    start_minute: w.start_minute,
                    end_minute: w.end_minute,
                })
                .collect(),
        });

    let links = match client
        .invoke(&tl::functions::account::GetBusinessChatLinks {})
        .await
    {
        Ok(tl::enums::account::BusinessChatLinks::Links(bcl)) => bcl
            .links
            .into_iter()
            .map(|tl::enums::BusinessChatLink::Link(l)| {
                let slug = extract_link_slug(&l.link);
                BusinessChatLink {
                    link: l.link,
                    message: l.message,
                    title: l.title,
                    views: l.views,
                    slug: if slug.is_empty() { None } else { Some(slug) },
                }
            })
            .collect(),
        Err(_) => Vec::new(),
    };

    Ok(BusinessProfile {
        work_hours,
        location,
        intro,
        links,
    })
}

pub async fn update_business_work_hours(
    pool: &MtprotoPool,
    account_id: &str,
    work_hours: Option<BusinessWorkHours>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let business_work_hours = work_hours.map(|wh| {
        tl::enums::BusinessWorkHours::Hours(tl::types::BusinessWorkHours {
            open_now: wh.open_now.unwrap_or(false),
            timezone_id: wh.timezone_id,
            weekly_open: wh
                .weekly_open
                .into_iter()
                .map(|w| {
                    tl::enums::BusinessWeeklyOpen::Open(tl::types::BusinessWeeklyOpen {
                        start_minute: w.start_minute,
                        end_minute: w.end_minute,
                    })
                })
                .collect(),
        })
    });

    client
        .invoke(&tl::functions::account::UpdateBusinessWorkHours { business_work_hours })
        .await
        .map_err(|e| format!("account.updateBusinessWorkHours failed: {e}"))
}

pub async fn update_business_location(
    pool: &MtprotoPool,
    account_id: &str,
    location: Option<BusinessLocation>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let (address, geo_point) = match location {
        Some(loc) => {
            let gp = match (loc.lat, loc.long) {
                (Some(lat), Some(long)) => {
                    Some(tl::enums::InputGeoPoint::Point(tl::types::InputGeoPoint {
                        lat,
                        long,
                        accuracy_radius: None,
                    }))
                }
                _ => None,
            };
            (Some(loc.address), gp)
        }
        None => (None, None),
    };

    client
        .invoke(&tl::functions::account::UpdateBusinessLocation { geo_point, address })
        .await
        .map_err(|e| format!("account.updateBusinessLocation failed: {e}"))
}

pub async fn update_business_intro(
    pool: &MtprotoPool,
    account_id: &str,
    intro: Option<BusinessIntro>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_intro = intro.map(|i| {
        tl::enums::InputBusinessIntro::Intro(tl::types::InputBusinessIntro {
            title: i.title,
            description: i.description,
            sticker: None,
        })
    });

    client
        .invoke(&tl::functions::account::UpdateBusinessIntro { intro: tl_intro })
        .await
        .map_err(|e| format!("account.updateBusinessIntro failed: {e}"))
}

pub async fn create_business_chat_link(
    pool: &MtprotoPool,
    account_id: &str,
    message: &str,
    title: Option<&str>,
) -> Result<BusinessChatLink, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::CreateBusinessChatLink {
            link: tl::enums::InputBusinessChatLink::Link(tl::types::InputBusinessChatLink {
                message: message.to_string(),
                entities: None,
                title: title.map(str::to_string).filter(|s| !s.is_empty()),
            }),
        })
        .await
        .map_err(|e| format!("account.createBusinessChatLink failed: {e}"))?;

    let tl::enums::BusinessChatLink::Link(l) = res;
    let slug = extract_link_slug(&l.link);
    Ok(BusinessChatLink {
        link: l.link,
        message: l.message,
        title: l.title,
        views: l.views,
        slug: if slug.is_empty() { None } else { Some(slug) },
    })
}

pub async fn edit_business_chat_link(
    pool: &MtprotoPool,
    account_id: &str,
    slug: &str,
    message: &str,
    title: Option<&str>,
) -> Result<BusinessChatLink, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::EditBusinessChatLink {
            slug: slug.to_string(),
            link: tl::enums::InputBusinessChatLink::Link(tl::types::InputBusinessChatLink {
                message: message.to_string(),
                entities: None,
                title: title.map(str::to_string).filter(|s| !s.is_empty()),
            }),
        })
        .await
        .map_err(|e| format!("account.editBusinessChatLink failed: {e}"))?;

    let tl::enums::BusinessChatLink::Link(l) = res;
    let resolved_slug = {
        let s = extract_link_slug(&l.link);
        if s.is_empty() {
            slug.to_string()
        } else {
            s
        }
    };
    Ok(BusinessChatLink {
        link: l.link,
        message: l.message,
        title: l.title,
        views: l.views,
        slug: Some(resolved_slug),
    })
}

pub async fn delete_business_chat_link(
    pool: &MtprotoPool,
    account_id: &str,
    slug: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    client
        .invoke(&tl::functions::account::DeleteBusinessChatLink {
            slug: slug.to_string(),
        })
        .await
        .map_err(|e| format!("account.deleteBusinessChatLink failed: {e}"))
}
