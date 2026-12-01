## ADDED Requirements

### Requirement: Reservations screen
The web application SHALL show, inside a site and to users who can read access on the whole site, a reservations section with the spaces that require reservation and the reservations of the next 30 days of the chosen one, by day, with status, group, time and authorized persons. Users who can manage access SHALL be able to request, approve, reject, cancel and change the authorized persons. Times SHALL use the time zone of the site.

#### Scenario: Agenda of a space
- **WHEN** an administrator opens the reservations of the party room
- **THEN** the application lists its reservations by day, each with its status, group and time

#### Scenario: Approve a pending reservation
- **WHEN** an administrator approves a pending reservation
- **THEN** the reservation shows as approved without reloading the page

#### Scenario: Overlap message
- **WHEN** an administrator approves a reservation that overlaps an approved one
- **THEN** the application shows the message of the server and the reservation stays pending

#### Scenario: Read-only users
- **WHEN** a guard opens the reservations section
- **THEN** the application shows the agenda without actions

### Requirement: Reservation settings in the space detail
The web application SHALL show, in the detail of a common space, whether it requires reservation and its scope, and SHALL let users who can manage spaces change it.

#### Scenario: Mark a space as requiring reservation
- **WHEN** an administrator marks the party room as requiring reservation only for guests
- **THEN** the detail of the space shows it and the space appears in the reservations section
