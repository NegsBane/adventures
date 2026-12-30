/**
 * Why somebody wants it done.
 *
 * `{giver}` is filled with the name of whoever offers the job. Every entry carries both outcomes,
 * because the failure branch is what gives the work weight: the vision's *"if you fail, the
 * daughter dies, and that NPC now hates your party"*.
 *
 * ## The reason has to explain the job
 *
 * The two were drawn without a look at each other, to get more combinations out of two small
 * tables, and a playtest was asked to put down five goblins because somebody's daughter had been
 * feverish for nine days. A template now names the reasons that can be behind it
 * (`QuestTemplate.motives`), three or more of them, so the same errand still differs from town to
 * town and always makes sense.
 */

import { Motivator } from '../types/Quest';

export type MotivatorTemplate = Omit<Motivator, 'summary'> & { template: string };

const why = (
    id: string, template: string, successOutcome: string, failureOutcome: string, success = 2, failure = -2
): MotivatorTemplate => ({ id, template, successOutcome, failureOutcome, successDisposition: success, failureDisposition: failure });

export const MOTIVATORS: MotivatorTemplate[] = [
    /* ---- The sick, and what they need ---- */
    why('sick_child', "{giver}'s daughter has been feverish for nine days.",
        'The fever breaks. {giver} will not forget it.',
        '{giver} buried her on a cold morning, and knows you did not come.', 3, -4),
    why('beds_full', '{giver} has nine in beds and shelves for four.',
        'The beds empty one by one, by the front door. {giver} has slept.',
        'The beds emptied by the back door. {giver} stopped counting.', 3, -3),
    why('winter_cough', 'Half a street is coughing, and {giver} is down to dried peel and good advice.',
        'The street is quiet at night again, and {giver} is thanked for it.',
        'The cough went on to the next street. {giver} went after it with empty hands.'),

    /* ---- What comes in the night ---- */
    why('carts_lost', 'Two carts have not arrived this month, and {giver} has run out of kind reasons why.',
        'The carts come in. {giver} counts them out loud, for the pleasure of it.',
        'There was a third cart. {giver} knew the driver.'),
    why('pens_raided', 'Something has been at the pens three nights in a row, and {giver} is the one who gets asked about it.',
        'The pens are quiet. {giver} has bought somebody a drink over it.',
        'There is nothing left in the pens to take. {giver} is still asked about it.'),
    why('watch_tired', 'The watch will not go past the last lamp after dark, and {giver} cannot honestly tell them to.',
        'The watch walks its round again. {giver} walked it with them, the first night.',
        'The watch stays in. {giver} has stopped putting it to them.'),
    why('kept_in', 'Nobody lets a child past the last house any more, and it is {giver} they all come to.',
        'There are children on the road again, making a noise about it. {giver} has complained, happily.',
        'The last house stands empty now. {giver} helped them load the cart.', 3, -3),
    why('purse_voted', 'The money for it was voted months ago, and {giver} would like to see it spent before it is voted back.',
        'The money is spent, and for once {giver} can say on what.',
        'The money was voted back. {giver} read out the vote.'),
    why('reputation', '{giver} has been called a coward once too often.',
        '{giver} walks the market like a person again.',
        'The name stuck. {giver} blames you for the half of it you owned.'),

    /* ---- Goods, money and stores ---- */
    why('debt', '{giver} owes money to people who do not send letters twice.',
        'The debt is settled. {giver} breathes again.',
        'They came for {giver} in the night. Nobody asks where.', 2, -3),
    why('winter_stores', '{giver} is short of stores and winter is not waiting.',
        'The stores hold. {giver} sees the season out.',
        '{giver} ate badly and lost two of the household.'),
    why('buyer_waiting', '{giver} promised a buyer, and the buyer has stopped being patient.',
        'The buyer went away content. {giver} kept the promise, and your name.',
        'The buyer went to somebody else, and told everybody why. {giver} tells everybody about you.'),
    why('short_count', 'The count came up short, and {giver} signed for it.',
        'The count is right. {giver} has burned the other page.',
        'The count was read out in front of people. {giver} signs for nothing now.'),
    why('lent_on_trust', '{giver} lent on a handshake, and the hand has been slow to come back.',
        'It came back, and with some of the interest. {giver} still shakes hands.',
        '{giver} lends on paper now, and to fewer people. You are not one of them.'),

    /* ---- A word with somebody ---- */
    why('unanswered', '{giver} has written three times and had no answer. A letter can be put down. A person at the door cannot.',
        'There is an answer. {giver} has read it more than once.',
        '{giver} has stopped writing, and minds it.'),
    why('not_in_person', '{giver} would go in person, and there is a reason it had better not be {giver}.',
        'It is said, and {giver} did not have to be the one to say it.',
        'It was never said. {giver} went in the end, and it went the way {giver} had feared.'),

    /* ---- The old places ---- */
    why('missing_brother', "{giver}'s brother went out to the old places and did not come back.",
        '{giver} has an answer at last, which is more than most get.',
        '{giver} still sets a place at the table. You could have told them.', 3, -3),
    why('missing_guest', "Somebody paid {giver} for a week's bed and slept in it for one night. The pack is still upstairs.",
        'The pack goes home, with a letter. {giver} wrote it.',
        'The pack is still upstairs. {giver} lets the room, and does not go in.', 2, -2),
    why('lights_below', 'There have been lights at the old places again, and {giver} is tired of saying that it is the moon.',
        'It is only the moon now. {giver} looks anyway.',
        'The lights are nearer. {giver} has stopped saying anything about them.'),
    why('inheritance', '{giver} stands to inherit, if anyone can prove where the old man went.',
        '{giver} signs for it, and remembers who made that possible.',
        'The claim lapsed to a cousin. {giver} took it badly, and personally.', 3, -2),
    why('rumour', '{giver} has heard a thing about the old places and cannot let it alone.',
        '{giver} has the truth of it, and tells it badly to everyone.',
        '{giver} went to look, alone, and was brought back. It is not spoken of.', 2, -3),
    why('two_failed', 'Two others took this on and brought it back undone. {giver} no longer reads out their names.',
        '{giver} has written your name where theirs were.',
        '{giver} has a third name not to read out.'),
    why('deep_ore', 'The old miners swore that the good ore went on down. {giver} would like to know whether they lied.',
        'They had not lied. {giver} went to their graves to say so.',
        '{giver} still does not know, and has stopped asking people who say they will find out.'),
    why('bad_nights', '{giver} has not slept well since the old marks stopped holding.',
        '{giver} sleeps. So does the street, though it does not know why.',
        'Nobody in the street sleeps now. {giver} told them who had said yes, and gone away.', 3, -3),
    why('shrine', '{giver} keeps a shrine nobody else attends any more.',
        'The lamps are lit again, and {giver} counts you a friend of it.',
        'The shrine went dark. {giver} says nothing, which is worse.'),
    why('page_missing', '{giver} has the tale with its middle torn out, and the middle is cut in stone somewhere.',
        'The tale has its middle back. {giver} reads it to anybody who stands still.',
        'The tale still has a hole in it. {giver} reads it that way, and stops, and looks at the door.'),
    why('wager', "{giver} has staked a year's candles on being right about this.",
        '{giver} was right, and has a great many candles.',
        '{giver} works by daylight now.'),
    why('oath', '{giver} swore something rash and has run out of ways to avoid it.',
        'The oath is kept. {giver} is lighter for it.',
        '{giver} is forsworn, and everybody knows who helped them fail.', 3, -3),

    /* ---- Work and hands ---- */
    why('apprentice', "{giver}'s apprentice ran off, and the work will not do itself.",
        'The bench is manned again. {giver} says you have a trade if you want it.',
        '{giver} closed the shop. Two families lost a living by it.'),
    why('order_due', '{giver} took an order with a date on it, and the date is not far off.',
        'It was done by the date, and {giver} made them admit it.',
        'The date went by. So did the next order.'),
    why('work_doubted', "Somebody has said that {giver}'s work is not what it was.",
        'Nobody says it now. {giver} keeps a piece on the counter for anybody who might.',
        '{giver} has started to say it too.'),
    why('thin_roster', '{giver} has five names on the roster, and two of them can stand.',
        'The roster is full, near enough. {giver} has stopped doing the nights alone.',
        '{giver} crossed out another name. It was not a bad one.'),
    why('better_paid', "Two of {giver}'s people left for better pay, and were honest about it.",
        'There are hands enough. {giver} pays them better, too.',
        'The rest left as well. {giver} could not think of a reason to stop them.'),

    /* ---- Somebody is lying ---- */
    why('nobody_talks', 'Things go missing, everybody knows who, and nobody will say it to {giver}.',
        'It is said now, out loud. {giver} did not even have to ask.',
        'Things still go missing. {giver} has stopped asking.'),
    why('knife_in_door', "Somebody left a knife in {giver}'s door. It was clean, which is how you know it was meant.",
        '{giver} keeps the knife in a drawer, and opens the door without looking first.',
        '{giver} has moved to a room with one window.', 3, -3),
    why('snares', '{giver} has found snares where there should be none, and they were not set for rabbits.',
        'The snares are gone. {giver} burned them, one at a time.',
        '{giver} walks with a stick now, and it is not for show.'),
    why('levy', '{giver} has been assessed for a levy they cannot possibly meet.',
        'The assessment is answered. {giver} keeps the roof over them.',
        "They took the house. {giver} works someone else's land now.", 2, -3),
    why('vouched', '{giver} is about to vouch for you, and would like it to have been true.',
        '{giver} vouched for you, and has not had to blush for it.',
        '{giver} had to take the words back, in the same room they were said in.', 2, -3),

    /* ---- Beasts, water, the shore ---- */
    why('beast_loose', 'The best animal {giver} has went up the hill on its own, and likes it there.',
        'It is back, and pretends it never left. {giver} pretends too.',
        'It is still up there. {giver} can see it, on clear days.'),
    why('beast_sold', '{giver} has sold it already, and cannot hand over a beast that will not be caught.',
        'It is sold, and gone, and {giver} was sorry for a moment.',
        '{giver} gave the money back, and it had been spent.'),
    why('beast_fathers', "It was {giver}'s father's, and never came to anybody else. Lately it does not come to {giver} either.",
        'It came when it was called. {giver} had to go and stand outside for a while.',
        'It never came. {giver} has left the gate open anyway.', 3, -2),
    why('sour_batch', 'The last batch went grey, and {giver} had to pour it out in the street.',
        'The new batch is clear. {giver} has put one aside with your name on it.',
        '{giver} poured out the next one as well. The street smells of it.'),
    why('guests_ill', "Three guests went home ill, and they had nothing in common but {giver}'s jug.",
        'Nobody has been ill since. {giver} drinks the first cup in front of them.',
        'People bring their own water now. {giver} lets them.'),
    why('wreck_night', 'There was a ship on the rocks, and by morning there was not. {giver} would like to know what she carried.',
        '{giver} knows what she carried, and has told nobody but you.',
        'The tide took what there was. {giver} still walks the line of it.'),
    why('salvage_right', 'Whatever the sea brings in belongs to whoever writes it down first, and {giver} means to be first.',
        '{giver} was first, and has shown everybody the page.',
        'Somebody else was first. {giver} found out from the page.')
];

export const MOTIVATORS_BY_ID: ReadonlyMap<string, MotivatorTemplate> = new Map(MOTIVATORS.map(one => [one.id, one]));
