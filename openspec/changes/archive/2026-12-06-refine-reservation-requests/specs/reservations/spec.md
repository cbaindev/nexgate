## MODIFIED Requirements

### Requirement: Reservation requests
The system SHALL let callers with permission to manage access request a reservation of a space that requires reservation for a person of the site, taking the person's current group in the site or, if there are several, the one chosen among them, with a day, a quantity up to the space maximum and, by hours, a start hour within its schedule, SHALL compute start and end in the site time zone and SHALL keep it pending.

#### Scenario: Request a reservation
- **WHEN** an administrator requests the party room, by hours with a maximum of 8 from 10:00 to 02:00, for the holder of the García group on Saturday from 20:00 for 6 hours
- **THEN** the system responds with HTTP 201 and a pending reservation of the García group from Saturday 20:00 to Sunday 02:00

#### Scenario: Space without reservation
- **WHEN** a caller requests a reservation of a space that does not require reservation
- **THEN** the system responds with HTTP 400

#### Scenario: Person without a group
- **WHEN** a caller requests a reservation for a person who is not a current member of any group of the site
- **THEN** the system responds with HTTP 400 and the error code `requester_without_unit`

#### Scenario: Person in several groups
- **WHEN** a caller requests a reservation for a person in two groups of the site without choosing one of them
- **THEN** the system responds with HTTP 400 for the group, and with one of them chosen the reservation keeps that group

#### Scenario: Asked by someone outside the group
- **WHEN** a caller requests a reservation for a person choosing a group the person is not a current member of
- **THEN** the system responds with HTTP 400

#### Scenario: Above the maximum
- **WHEN** a caller requests the party room for 9 hours
- **THEN** the system responds with HTTP 400

#### Scenario: Outside the schedule
- **WHEN** a caller requests the party room on Saturday from 23:00 for 4 hours
- **THEN** the system responds with HTTP 400, because it would end after 02:00

#### Scenario: By days
- **WHEN** a caller requests the barbecue area, by days with a maximum of 2, from Saturday for 2 days
- **THEN** the reservation goes from Saturday 00:00 to Monday 00:00 in the site time zone

#### Scenario: Start in the past
- **WHEN** a caller requests a reservation that would start before now
- **THEN** the system responds with HTTP 400
