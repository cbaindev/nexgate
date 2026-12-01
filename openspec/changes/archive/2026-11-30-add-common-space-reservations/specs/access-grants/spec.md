## ADDED Requirements

### Requirement: Grants to spaces that require reservation
The system SHALL reject manual allow grants to a space that requires reservation for everyone, or only for guests when the subject is not a member of any group of the site, and SHALL leave such allow grants, also to an ancestor of the space, out of the policy of the access points to that space. Grants with the origin `reservation` SHALL NOT be changed through the grant operations. Deny grants SHALL keep winning.

#### Scenario: Manual permit for everyone scope
- **WHEN** a caller creates a manual allow grant to a space that requires reservation for everyone
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a guest
- **WHEN** a caller creates a manual allow grant to a space that requires reservation only for guests, for a subject who is not a member of any group
- **THEN** the system responds with HTTP 400 and a stable error code

#### Scenario: Manual permit for a member
- **WHEN** a caller creates a manual allow grant to that space for a member of a group of the site
- **THEN** the grant is created and opens the space

#### Scenario: A grant to the whole site does not bypass the reservation
- **WHEN** a guest has a manual allow grant to the root space of the site and no reservation
- **THEN** the guest is denied at the door of a space that requires reservation

#### Scenario: Manual operation on a reservation grant
- **WHEN** a caller deletes a grant with the origin `reservation` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept
