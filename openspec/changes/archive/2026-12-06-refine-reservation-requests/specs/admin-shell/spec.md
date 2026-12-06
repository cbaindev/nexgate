## MODIFIED Requirements

### Requirement: Reservations screen
The web application SHALL show, inside a site and to users who can read access on the whole site, a reservations section with the reservations of the next 30 days by day, with status, group, time and authorized persons. Users who can manage access SHALL request by person, found by name or document, with a day, a start and a quantity within the space rules, and SHALL approve, reject, cancel and change authorized persons. Times SHALL use the site time zone.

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

#### Scenario: Request by person
- **WHEN** an administrator finds a person by document number, chooses Saturday, 20:00 and 6 hours for the party room
- **THEN** the form shows that it goes from 20:00 to 02:00, does not ask for the group when the person has only one, and the new reservation appears as pending

#### Scenario: Person in several groups
- **WHEN** an administrator chooses a person who is a member of two groups
- **THEN** the form asks to choose one of those two groups

#### Scenario: Only valid times
- **WHEN** an administrator requests the party room, from 10:00 to 02:00 with a maximum of 8 hours, starting at 22:00
- **THEN** the form offers start hours only within the schedule and at most 4 hours

### Requirement: Reservation settings in the space detail
The web application SHALL show, in the detail of a common space, whether it requires reservation, its scope and its time rules, and SHALL let users who can manage spaces change them.

#### Scenario: Mark a space as requiring reservation
- **WHEN** an administrator marks the party room as requiring reservation only for guests
- **THEN** the detail of the space shows it and the space appears in the reservations section

#### Scenario: Set the time rules
- **WHEN** an administrator sets the party room by hours, with a maximum of 8, from 10:00 to 02:00
- **THEN** the detail of the space shows those rules
